"use strict";

(function startAdmin() {

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            startAdmin,
            { once: true }
        );
        return;
    }

    const $ = id => document.getElementById(id);
    const form = $("addForm");

    if (!form || form.dataset.ready) return;

    form.dataset.ready = "yes";

    // =====================================
    // STORAGE KEYS
    // =====================================

    const DB = "serveease.accounts.v1";
    const BOOK = "serveeaseBookings";
    const BLOCK = "serveeaseDisabledProviders";
    const HOURS = "serveeaseAvailability";
    const UID = "serveease.user.v1";
    const VERSION = "serveease.sessionVersion.v1";
    const THEME = "serveeaseTheme";

    const prefixes = {
        customer: "C",
        provider: "P",
        admin: "A"
    };

    const services = [
        "Plumbing",
        "Electrical",
        "Cleaning",
        "AC Repair",
        "Painting",
        "Carpentry",
        "Nutrition"
    ];

    // =====================================
    // STORAGE FUNCTIONS
    // =====================================

    function readList(key) {

        const value = JSON.parse(
            localStorage.getItem(key) ?? "[]"
        );

        if (!Array.isArray(value)) {
            throw new Error("Invalid saved data.");
        }

        return value;
    }

    function save(key, data) {
        localStorage.setItem(key, JSON.stringify(data));
    }

    // =====================================
    // STATUS MESSAGES
    // =====================================

    function message(text) {

        $("message").textContent = text;

        $("message").scrollIntoView({
            block: "nearest"
        });

    }

    function run(fn) {

        try {
            fn();
        } catch (error) {

            console.error(error);

            message(
                error.message ||
                "Please refresh and try again."
            );

        }

    }

    // =====================================
    // CREATE HTML ELEMENT
    // =====================================

    function make(tag, className = "", text = "") {

        const element = document.createElement(tag);

        element.className = className;
        element.textContent = text;

        return element;
    }

    // =====================================
    // ADMIN LOGOUT
    // =====================================

    function logout() {

        $("panel").hidden = true;

        [
            UID,
            VERSION,
            "serveeaseRole",
            "serveeaseDemoLogin"

        ].forEach(key => {
            sessionStorage.removeItem(key);
        });

        location.replace("login.html");
    }

    // =====================================
    // VERIFY ADMIN SESSION
    // =====================================

    function admin() {

        let db;

        try {

            db = JSON.parse(
                localStorage.getItem(DB) ?? "null"
            );

        } catch {

            $("panel").hidden = true;

            throw new Error(
                "Unable to read saved accounts."
            );

        }

        const id = sessionStorage.getItem(UID);

        const me = Array.isArray(db?.users)
            ? db.users.find(user =>
                user?.id === id &&
                user.role === "admin"
            )
            : null;

        if (

            me &&

            db.generation &&

            String(db.generation) ===
            sessionStorage.getItem(VERSION) &&

            sessionStorage.getItem(
                "serveeaseDemoLogin"
            ) === "yes" &&

            sessionStorage.getItem(
                "serveeaseRole"
            ) === "admin"

        ) {

            return { db, me };

        }

        $("panel").hidden = true;

        location.replace("login.html?role=admin");

        throw new Error(
            "Please sign in as an administrator."
        );
    }

    // =====================================
    // PROVIDER APPROVAL LOGIC
    // =====================================

    function approvalOf(user) {

        return user.approval ??
            (
                user.sample === true
                    ? "approved"
                    : "pending"
            );

    }

    // =====================================
    // PROVIDER ADDITIONAL FIELDS
    // =====================================

    function providerFields() {

        const hide =
            $("role").value !== "provider";

        $("extra").hidden = hide;
        $("extra").disabled = hide;

    }

    // =====================================
    // PASSWORD HASHING
    // COMPATIBLE WITH AUTH.JS
    // =====================================

    async function passwordHash(password, salt) {

        if (!window.crypto?.subtle) {

            throw new Error(
                "Open ServeEase using Live Server on localhost."
            );

        }

        const encoder = new TextEncoder();

        const key = await crypto.subtle.importKey(
            "raw",
            encoder.encode(password),
            "PBKDF2",
            false,
            ["deriveBits"]
        );

        const bits = await crypto.subtle.deriveBits(

            {
                name: "PBKDF2",
                salt: encoder.encode(salt),
                iterations: 600000,
                hash: "SHA-256"
            },

            key,
            256

        );

        return Array.from(

            new Uint8Array(bits),

            number => number
                .toString(16)
                .padStart(2, "0")

        ).join("");

    }

    // =====================================
    // CREATE NEW ACCOUNT
    // =====================================

    form.onsubmit = async event => {

        event.preventDefault();

        if (
            $("create").disabled ||
            !form.reportValidity()
        ) return;

        $("create").disabled = true;
        $("create").textContent = "Creating Account...";

        try {

            const initial = admin();

            const data = Object.fromEntries(
                new FormData(form)
            );

            const role = data.role;
            const name = data.name.trim();

            const email = data.email
                .trim()
                .toLowerCase();

            const phone = data.phone.trim();
            const city = data.city.trim();
            const password = data.password;

            // VALIDATE ACCOUNT DETAILS

            if (

                !Object.hasOwn(prefixes, role) ||
                name.length < 2 ||
                !email ||
                !city ||
                !/^\d{10}$/.test(phone) ||
                !password.trim() ||
                password.length < 8

            ) {

                throw new Error(
                    "Please enter valid account details."
                );

            }

            // VALIDATE PROVIDER DETAILS

            const fee = Number(data.fee);
            const years = Number(data.years);

            if (

                role === "provider" &&

                (
                    !services.includes(data.service) ||
                    !data.years?.trim() ||
                    !Number.isSafeInteger(fee) ||
                    fee < 1 ||
                    !Number.isSafeInteger(years) ||
                    years < 0 ||
                    years > 80
                )

            ) {

                throw new Error(
                    "Check service, visit fee and experience."
                );

            }

            // GENERATE PASSWORD HASH

            const salt = crypto.getRandomValues(
                new Uint8Array(16)
            ).join("-");

            const hash = await passwordHash(
                password,
                salt
            );

            // VERIFY SESSION AGAIN

            const { db, me } = admin();

            if (

                initial.me.id !== me.id ||

                initial.db.generation !== db.generation

            ) {

                throw new Error(
                    "Session changed. Please try again."
                );

            }

            // PREVENT DUPLICATE EMAILS

            const exists = db.users.some(user =>

                user.role === role &&

                String(user.email || "")
                    .trim()
                    .toLowerCase() === email

            );

            if (exists) {

                throw new Error(
                    "This email already has an account for this role."
                );

            }

            // GENERATE UNIQUE ACCOUNT ID

            const number = Number(db.next);

            if (

                !Number.isSafeInteger(number) ||
                number < 1 ||
                !Number.isSafeInteger(number + 1)

            ) {

                throw new Error(
                    "Invalid account counter."
                );

            }

            const id = prefixes[role] + "-" + number;

            if (

                db.users.some(user =>

                    user.id === id ||

                    (
                        role === "provider" &&
                        Number(user.pid) === number
                    )

                )

            ) {

                throw new Error(
                    "Account ID already exists."
                );

            }

            // CREATE USER OBJECT

            const user = {
                id,
                name,
                email,
                phone,
                city,
                role,
                salt,
                hash
            };

            // ADD PROVIDER INFORMATION

            if (role === "provider") {

                Object.assign(user, {

                    pid: number,
                    service: data.service,
                    fee,
                    years,
                    paused: false,

                    // Admin-created providers
                    // are directly approved.

                    approval: "approved",

                    photo: "",
                    certificate: ""

                });

            }

            // SAVE ACCOUNT

            db.users.push(user);

            db.next = number + 1;

            save(DB, db);

            form.reset();

            providerFields();

            $("editor").open = false;

            $("filter").value = "";

            render();

            message(
                "Account created successfully. Login ID: " + id
            );

        } catch (error) {

            console.error(error);

            message(
                error.message ||
                "Account creation failed."
            );

        } finally {

            $("create").disabled = false;

            $("create").textContent = "Create Account";

        }

    };

    // =====================================
    // APPROVE OR REJECT PROVIDER
    // =====================================

    function review(id, previous, decision) {

        admin();

        const allowed = {

            pending: ["approved", "rejected"],

            rejected: ["pending"]

        };

        if (!allowed[previous]?.includes(decision)) {

            return message(
                "Invalid approval status change."
            );

        }

        if (

            decision === "rejected" &&

            !confirm(
                "Reject this provider application?"
            )

        ) return;

        const { db } = admin();

        const provider = db.users.find(user =>

            user.id === id &&
            user.role === "provider"

        );

        if (

            !provider ||

            approvalOf(provider) !== previous

        ) {

            render();

            return message(
                "This application has already changed."
            );

        }

        // UPDATE APPROVAL STATUS

        provider.approval = decision;

        save(DB, db);

        render();

        if (decision === "approved") {

            message(
                provider.name +
                " has been approved successfully."
            );

        } else if (decision === "rejected") {

            message(
                provider.name +
                "'s application has been rejected."
            );

        } else {

            message(
                provider.name +
                "'s application has been reopened."
            );

        }

    }

    // =====================================
    // ENABLE OR DISABLE PROVIDER
    // =====================================

    function setHidden(id, hide) {

        const { db } = admin();

        const provider = db.users.find(user =>

            user.id === id &&
            user.role === "provider"

        );

        if (

            !provider ||

            approvalOf(provider) !== "approved"

        ) {

            return render();

        }

        const pid = Number(provider.pid);

        if (

            !Number.isSafeInteger(pid) ||
            pid < 1

        ) {

            throw new Error(
                "Invalid provider ID."
            );

        }

        const blocked = new Set(
            readList(BLOCK).map(Number)
        );

        if (hide) {

            blocked.add(pid);

        } else {

            blocked.delete(pid);

        }

        save(BLOCK, [...blocked]);

        render();

        message(

            hide

                ? "Provider listing disabled."

                : provider.paused

                    ? "Restriction removed. Provider is still paused."

                    : "Provider listing enabled."

        );

    }

    // =====================================
    // DELETE ACCOUNT
    // =====================================

    function removeAccount(id) {

        admin();

        const answer = prompt(

            "Delete account " + id +

            "? Booking history will remain. " +

            "Type " + id + " to confirm."

        );

        if (answer !== id) return;

        const { db, me } = admin();

        const user = db.users.find(
            account => account.id === id
        );

        if (!user) return render();

        // PROTECT LAST ADMINISTRATOR

        if (

            user.role === "admin" &&

            db.users.filter(

                account => account.role === "admin"

            ).length === 1

        ) {

            return message(
                "You cannot delete the last administrator."
            );

        }

        // PREPARE PROVIDER CLEANUP

        let blocked;
        let hours;

        if (user.role === "provider") {

            const pid = Number(user.pid);

            blocked = readList(BLOCK).filter(
                value => Number(value) !== pid
            );

            hours = JSON.parse(
                localStorage.getItem(HOURS) ?? "{}"
            );

            if (

                !hours ||
                typeof hours !== "object" ||
                Array.isArray(hours)

            ) {

                throw new Error(
                    "Invalid saved availability."
                );

            }

            delete hours[pid];

        }

        // REMOVE ACCOUNT

        db.users = db.users.filter(
            account => account.id !== id
        );

        save(DB, db);

        // REMOVE PROVIDER RESTRICTIONS
        // AND AVAILABILITY

        if (user.role === "provider") {

            save(BLOCK, blocked);

            save(HOURS, hours);

        }

        // LOGOUT IF ADMIN DELETES OWN ACCOUNT

        if (me.id === id) {

            return logout();

        }

        render();

        message(

            "Account " + id +

            " deleted. Booking history was preserved."

        );

    }

    // =====================================
    // CREATE ACTION BUTTON
    // =====================================

    function action(parent, label, cls, callback) {

        const button = make(
            "button",
            cls,
            label
        );

        button.type = "button";

        button.onclick = () => {
            run(callback);
        };

        parent.append(button);

    }

    // =====================================
    // PROVIDER DOCUMENT PREVIEW
    // =====================================

    function preview(parent, label, src) {

        if (

            !/^data:image\/(png|jpeg|webp);base64,/i
                .test(src || "")

        ) return;

        const box = make("details");

        const title = make(
            "summary",
            "",
            label
        );

        const image = document.createElement("img");

        title.style.fontSize = "14px";

        title.style.marginTop = "10px";

        image.alt = label;

        image.loading = "lazy";

        image.src = src;

        image.style.width = "min(100%, 360px)";

        image.style.borderRadius = "12px";

        box.append(title, image);

        parent.append(box);

    }

    // =====================================
    // PROVIDER STATUS
    // =====================================

    function providerStatus(user, blocked) {

        const approval = approvalOf(user);

        if (approval === "pending") {

            return "Pending approval";

        }

        if (approval === "rejected") {

            return "Rejected";

        }

        if (approval !== "approved") {

            return "Unknown approval status";

        }

        if (blocked.has(Number(user.pid))) {

            return "Disabled by admin";

        }

        if (user.paused) {

            return "Paused by provider";

        }

        return "Approved";

    }

    // =====================================
    // DISPLAY ACCOUNT CARD
    // =====================================

    function accountCard(user, me, blocked) {

        const row = make(
            "article",
            "admin-account"
        );

        const info = make(
            "div",
            "account-info"
        );

        const name = make(
            "strong",
            "",
            user.name + " · " + user.id
        );

        const fields = [
            user.role,
            user.email,
            user.phone,
            user.city
        ];

        const provider =
            user.role === "provider";

        const approval = approvalOf(user);

        const hidden = blocked.has(
            Number(user.pid)
        );

        if (provider) {

            fields.push(

                user.service,

                "₹" + user.fee + " / visit",

                user.years + " years experience"

            );

        }

        const details = make(

            "p",

            "",

            fields.filter(Boolean).join(" · ")

        );

        info.append(name, details);

        // DISPLAY PROVIDER STATUS

        if (provider) {

            const status = providerStatus(
                user,
                blocked
            );

            const statusClass =

                approval === "pending"

                    ? "pending"

                    : approval !== "approved" || hidden

                        ? "rejected"

                        : user.paused

                            ? "pending"

                            : "completed";

            info.append(

                make(
                    "span",
                    "status " + statusClass,
                    status
                )

            );

            // PROFILE PHOTO PREVIEW

            preview(
                info,
                "Profile Photo",
                user.photo
            );

            // CERTIFICATE PREVIEW

            preview(
                info,
                "Qualification Certificate",
                user.certificate
            );

        }

        row.append(info);

        const buttons = make(
            "div",
            "account-actions"
        );

        // =================================
        // PENDING PROVIDER
        // =================================

        if (provider) {

            if (approval === "pending") {

                action(

                    buttons,

                    "Approve",

                    "",

                    () => review(
                        user.id,
                        approval,
                        "approved"
                    )

                );

                action(

                    buttons,

                    "Reject",

                    "danger",

                    () => review(
                        user.id,
                        approval,
                        "rejected"
                    )

                );

            }

                // =============================
                // REJECTED PROVIDER
            // =============================

            else if (approval === "rejected") {

                action(

                    buttons,

                    "Reopen",

                    "secondary",

                    () => review(
                        user.id,
                        approval,
                        "pending"
                    )

                );

            }

                // =============================
                // APPROVED PROVIDER
            // =============================

            else if (approval === "approved") {

                action(

                    buttons,

                    hidden ? "Enable" : "Disable",

                    "secondary",

                    () => setHidden(
                        user.id,
                        !hidden
                    )

                );

            }

        }

        // DELETE ACCOUNT BUTTON

        action(

            buttons,

            user.id === me.id

                ? "Delete My Account"

                : "Delete",

            "danger",

            () => removeAccount(user.id)

        );

        row.append(buttons);

        return row;

    }

    // =====================================
    // DISPLAY BOOKING CARD
    // =====================================

    function bookingCard(booking) {

        const row = make(
            "article",
            "admin-booking"
        );

        const info = make("div");

        const title = make(

            "strong",

            "",

            booking.service || "Service"

        );

        const details = make(

            "p",

            "",

            [

                booking.provider,

                booking.customerId,

                booking.date,

                booking.timeLabel || booking.time,

                booking.price != null

                    ? "₹" + booking.price

                    : ""

            ].filter(Boolean).join(" · ")

        );

        const status = make(

            "span",

            "status " +

            String(booking.status || "")

                .toLowerCase()

                .replace(/[^a-z0-9]+/g, "-"),

            booking.status || "Unknown"

        );

        info.append(title, details);

        row.append(info, status);

        return row;

    }

    // =====================================
    // RENDER ADMIN DASHBOARD
    // =====================================

    function render() {

        const { db, me } = admin();

        const jobs = readList(BOOK);

        const blocked = new Set(
            readList(BLOCK).map(Number)
        );

        // DARK MODE

        document.body.classList.toggle(

            "premium-dark",

            localStorage.getItem(THEME) === "dark"

        );

        // ADMIN INFORMATION

        $("identity").textContent =
            me.name + " · " + me.id;

        // DASHBOARD STATISTICS

        $("customers").textContent =

            db.users.filter(
                user => user.role === "customer"
            ).length;

        $("providers").textContent =

            db.users.filter(
                user => user.role === "provider"
            ).length;

        $("bookings").textContent = jobs.length;

        // =================================
        // ACCOUNT SEARCH
        // =================================

        const query = $("filter").value

            .trim()

            .toLowerCase()

            .split(/\s+/)

            .filter(Boolean);

        const list = $("accounts");

        list.replaceChildren();

        // SHOW PENDING PROVIDERS FIRST

        const users = [...db.users].sort((a, b) => {

            const pending = user =>

                user.role === "provider" &&

                approvalOf(user) === "pending"

                    ? 0

                    : 1;

            return pending(a) - pending(b);

        });

        // DISPLAY ACCOUNTS

        for (const user of users) {

            const text = [

                user.name,
                user.id,
                user.role,
                user.email,
                user.phone,
                user.city,
                user.service,

                user.role === "provider"

                    ? providerStatus(user, blocked)

                    : ""

            ].join(" ").toLowerCase();

            if (

                !query.every(word =>
                    text.includes(word)
                )

            ) continue;

            list.append(
                accountCard(user, me, blocked)
            );

        }

        // EMPTY ACCOUNT SEARCH

        if (!list.children.length) {

            list.append(

                make(
                    "p",
                    "empty-message",
                    "No matching accounts found."
                )

            );

        }

        // =================================
        // DISPLAY ALL BOOKINGS
        // =================================

        const bookingList = $("jobs");

        bookingList.replaceChildren();

        for (const booking of jobs) {

            bookingList.append(
                bookingCard(booking)
            );

        }

        if (!jobs.length) {

            bookingList.append(

                make(
                    "p",
                    "empty-message",
                    "No bookings yet."
                )

            );

        }

        // SHOW ADMIN PANEL

        $("panel").hidden = false;

    }

    // =====================================
    // RESET DEMO DATABASE
    // =====================================

    $("resetDemo").onclick = () => {

        run(() => {

            admin();

            const answer = prompt(

                "Delete all demo accounts, bookings, " +

                "working hours and listing restrictions? " +

                "Type RESET SERVEEASE to confirm."

            );

            if (

                answer !== "RESET SERVEEASE"

            ) return;

            admin();

            [
                BOOK,
                HOURS,
                BLOCK,
                DB

            ].forEach(key => {

                localStorage.removeItem(key);

            });

            logout();

        });

    };

    // =====================================
    // EVENT LISTENERS
    // =====================================

    $("role").onchange = providerFields;

    $("filter").oninput = () => {

        run(render);

    };

    $("logout").onclick = logout;

    // =====================================
    // AUTOMATIC DATA SYNCHRONIZATION
    // =====================================

    window.addEventListener("storage", event => {

        if (

            [
                DB,
                BOOK,
                BLOCK,
                THEME,
                null

            ].includes(event.key)

        ) {

            run(render);

        }

    });

    // CHECK SESSION WHEN RETURNING

    window.addEventListener("pageshow", event => {

        if (event.persisted) {

            providerFields();

            run(render);

        }

    });

    // =====================================
    // INITIALIZE ADMIN DASHBOARD
    // =====================================

    providerFields();

    run(render);

})();