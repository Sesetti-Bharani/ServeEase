"use strict";

;(() => {

    const $ = id => document.getElementById(id);

    // ======================================
    // STORAGE KEYS
    // ======================================

    const DB = "serveease.accounts.v1";
    const BOOK = "serveeaseBookings";
    const HOURS = "serveeaseAvailability";
    const BLOCKED = "serveeaseDisabledProviders";
    const USER = "serveease.user.v1";
    const VERSION = "serveease.sessionVersion.v1";
    const THEME = "serveeaseTheme";

    // ======================================
    // STORAGE FUNCTIONS
    // ======================================

    function read(key, fallback) {
        return JSON.parse(
            localStorage.getItem(key) ?? "null"
        ) ?? fallback;
    }

    function save(key, value) {
        localStorage.setItem(
            key,
            JSON.stringify(value)
        );
    }

    // ======================================
    // BOOKING STATUS WORKFLOW
    // ======================================

    const steps = {

        Pending: [
            ["Accept Request", "Confirmed"],
            ["Reject Request", "Rejected"]
        ],

        Confirmed: [
            ["On the Way", "On the Way"],
            ["Start Service", "In Progress"]
        ],

        "On the Way": [
            ["Start Service", "In Progress"]
        ],

        "In Progress": [
            ["Complete Service", "Completed"]
        ]

    };

    const days = [
        "Sunday",
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday"
    ];

    const times = [
        ["09:00", "9 AM - 11 AM"],
        ["11:00", "11 AM - 1 PM"],
        ["14:00", "2 PM - 4 PM"],
        ["16:00", "4 PM - 6 PM"]
    ];

    let hoursDirty = false;
    let leaving = false;

    // ======================================
    // DISPLAY MESSAGES
    // ======================================

    function message(text) {
        $("notice").textContent = text;
    }

    // ======================================
    // PROVIDER APPROVAL LOGIC
    // ======================================

    function approvalOf(user) {

        return user.approval ??
            (
                user.sample === true
                    ? "approved"
                    : "pending"
            );

    }

    // ======================================
    // CLEAR SESSION
    // ======================================

    function clearSession() {

        [
            USER,
            VERSION,
            "serveeaseRole",
            "serveeaseDemoLogin"
        ].forEach(key => {
            sessionStorage.removeItem(key);
        });

    }

    // ======================================
    // LOGOUT
    // ======================================

    function logout() {

        if (leaving) return;

        leaving = true;

        $("panel").hidden = true;

        clearSession();

        location.replace("login.html");

    }

    // ======================================
    // CHECK PROVIDER SESSION
    // ======================================

    function account() {

        if (leaving) return null;

        const db = read(DB, {});

        const user = Array.isArray(db.users)
            ? db.users.find(
                u => u.id === sessionStorage.getItem(USER)
            )
            : null;

        if (

            sessionStorage.getItem(
                "serveeaseDemoLogin"
            ) !== "yes" ||

            sessionStorage.getItem(
                "serveeaseRole"
            ) !== "provider" ||

            !db.generation ||

            String(db.generation) !==
            sessionStorage.getItem(VERSION) ||

            user?.role !== "provider" ||

            !Number.isSafeInteger(Number(user.pid)) ||

            Number(user.pid) < 1

        ) {

            $("panel").hidden = true;

            leaving = true;

            clearSession();

            location.replace(
                "login.html?role=provider"
            );

            return null;

        }

        // ==================================
        // CHECK ADMIN APPROVAL
        // ==================================

        const approval = approvalOf(user);

        if (approval !== "approved") {

            $("panel").hidden = true;

            if (approval === "rejected") {

                message(
                    "Your application was rejected. Please contact the administrator."
                );

            } else {

                message(
                    "Your registration is waiting for administrator approval."
                );

            }

            return null;

        }

        return { db, user };

    }

    // ======================================
    // ERROR HANDLING
    // ======================================

    function run(action) {

        try {

            const state = account();

            if (state) {
                action(state);
            }

        } catch (error) {

            console.error(error);

            $("panel").hidden = true;

            message(
                "Could not read or save demo data. Refresh and try again."
            );

        }

    }

    // ======================================
    // CHECK ADMIN LISTING RESTRICTION
    // ======================================

    function isBlocked(pid) {

        const blocked = read(BLOCKED, []);

        return blocked
            .map(Number)
            .includes(Number(pid));

    }

    // ======================================
    // FORMAT PRICE
    // ======================================

    function money(value) {

        if (value == null || value === "") {
            return "—";
        }

        const amount = Number(value);

        return Number.isFinite(amount)
            ? "₹" + amount.toLocaleString("en-IN")
            : "—";

    }

    // ======================================
    // CREATE HTML ELEMENT
    // ======================================

    function make(tag, className = "", text = "") {

        const element = document.createElement(tag);

        element.className = className;
        element.textContent = text;

        return element;

    }

    // ======================================
    // UPDATE BOOKING STATUS
    // ======================================

    function changeJob(id, previous, next) {

        // CONFIRM REJECTION BEFORE READING
        // THE LATEST BOOKING DATA

        if (

            next === "Rejected" &&

            !window.confirm(
                "Are you sure you want to reject this booking?"
            )

        ) return;

        run(({ user }) => {

            const jobs = read(BOOK, []);

            const matches = jobs.filter(booking =>

                booking.id === id &&

                Number(booking.providerId) ===
                Number(user.pid)

            );

            const job = matches[0];

            // VERIFY BOOKING OWNERSHIP AND STATUS

            if (

                matches.length !== 1 ||

                !job ||

                job.status !== previous ||

                !steps[previous]?.some(
                    pair => pair[1] === next
                )

            ) {

                render();

                message(
                    "This request changed. Please check its latest status."
                );

                return;

            }

            // SAVE NEW STATUS

            job.status = next;

            job.updatedAt = new Date().toISOString();

            save(BOOK, jobs);

            render();

            message(
                "Request updated to " + next + "."
            );

            window.dispatchEvent(
                new Event("se-bookings-updated")
            );

        });

    }

    // ======================================
    // CREATE BOOKING CARD
    // ======================================

    function bookingCard(booking) {

        const row = make(
            "article",
            "provider-job"
        );

        const info = make(
            "div",
            "job-info"
        );

        const title = make(
            "h3",
            "",
            booking.service || "Service"
        );

        const status = make(

            "span",

            "status " +

            String(booking.status || "")
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-"),

            booking.status || "Unknown"

        );

        const customer = make(

            "p",

            "",

            "Customer: " +

            (
                booking.fullname ||
                booking.fullName ||
                booking.customerName ||
                booking.name ||
                "Customer"
            )

        );

        const detail = make(

            "p",

            "",

            [
                booking.date,
                booking.timeLabel || booking.time,
                money(booking.price)
            ].filter(Boolean).join(" · ")

        );

        info.append(
            title,
            status,
            customer,
            detail
        );

        // SHOW CONTACT DETAILS ONLY FOR
        // CONFIRMED AND ACTIVE BOOKINGS

        if (

            [
                "Confirmed",
                "On the Way",
                "In Progress"
            ].includes(booking.status)

        ) {

            if (booking.phone) {

                info.append(

                    make(
                        "p",
                        "",
                        "Phone: " + booking.phone
                    )

                );

            }

            if (booking.address) {

                info.append(

                    make(
                        "p",
                        "",
                        "Address: " + booking.address
                    )

                );

            }

        }

        row.append(info);

        // ==================================
        // BOOKING ACTIONS
        // ==================================

        const actions = make(
            "div",
            "job-actions"
        );

        for (

            const [label, next] of
        steps[booking.status] || []

            ) {

            const button = make(

                "button",

                next === "Rejected"
                    ? "danger-btn"
                    : "primary-btn",

                label

            );

            button.type = "button";

            button.addEventListener("click", () => {

                changeJob(
                    booking.id,
                    booking.status,
                    next
                );

            });

            actions.append(button);

        }

        row.append(actions);

        return row;

    }

    // ======================================
    // DISPLAY PROVIDER DASHBOARD
    // ======================================

    function render() {

        run(({ user }) => {

            // DARK MODE

            document.body.classList.toggle(

                "premium-dark",

                localStorage.getItem(THEME) === "dark"

            );

            const pid = Number(user.pid);

            const blocked = isBlocked(pid);

            // ==================================
            // PROVIDER PROFILE
            // ==================================

            $("person").textContent = user.name;

            $("details").textContent = [

                user.id,
                user.service,
                user.city,
                money(user.fee) + " / visit"

            ].filter(Boolean).join(" · ");

            // ==================================
            // LISTING VISIBILITY
            // ==================================

            $("visibility").textContent =

                blocked

                    ? "Hidden by admin"

                    : user.paused

                        ? "Listing paused"

                        : "Visible in search";

            $("pause").disabled = blocked;

            $("pause").textContent =

                user.paused

                    ? "Resume listing"

                    : "Pause listing";

            // ==================================
            // GET PROVIDER'S OWN BOOKINGS
            // ==================================

            const mine = read(BOOK, []).filter(

                booking =>

                    Number(booking.providerId) === pid

            );

            const pending = mine.filter(

                booking => booking.status === "Pending"

            ).length;

            const active = mine.filter(

                booking => [

                    "Confirmed",
                    "On the Way",
                    "In Progress"

                ].includes(booking.status)

            ).length;

            const completed = mine.filter(

                booking => booking.status === "Completed"

            ).length;

            // ==================================
            // BOOKING COUNTS
            // ==================================

            $("count").textContent =

                pending + " pending · " +

                active + " active · " +

                completed + " completed · " +

                mine.length + " total";

            const list = $("jobs");

            list.replaceChildren();

            // EMPTY BOOKINGS

            if (!mine.length) {

                list.append(

                    make(
                        "p",
                        "empty-message",
                        "No service requests yet."
                    )

                );

            }

            // ==================================
            // SORT BOOKINGS BY STATUS
            // ==================================

            const priority = {

                Pending: 0,
                Confirmed: 1,
                "On the Way": 2,
                "In Progress": 3,
                Completed: 4,
                Cancelled: 5,
                Rejected: 6

            };

            mine.sort((a, b) =>

                (priority[a.status] ?? 99) -

                (priority[b.status] ?? 99)

            );

            // DISPLAY BOOKINGS

            for (const booking of mine) {

                list.append(
                    bookingCard(booking)
                );

            }

            $("panel").hidden = false;

        });

    }

    // ======================================
    // PAUSE OR RESUME LISTING
    // ======================================

    function toggleListing() {

        run(({ db, user }) => {

            if (isBlocked(user.pid)) {

                render();

                message(
                    "Your listing is restricted by the administrator."
                );

                return;

            }

            user.paused = !user.paused;

            save(DB, db);

            render();

            message(

                user.paused

                    ? "Your listing is paused. Existing bookings are unchanged."

                    : "Your listing is visible again."

            );

        });

    }

    // ======================================
    // DISPLAY WEEKLY AVAILABILITY
    // ======================================

    function showHours() {

        run(({ user }) => {

            const all = read(HOURS, {});

            const schedule = all[user.pid];

            $("hours").replaceChildren();

            $("saved").textContent = "";

            hoursDirty = false;

            days.forEach((day, index) => {

                const row = make(
                    "div",
                    "day"
                );

                const title = make(
                    "strong",
                    "",
                    day
                );

                row.append(title);

                for (const [time, text] of times) {

                    const label =
                        document.createElement("label");

                    const input =
                        document.createElement("input");

                    input.type = "checkbox";

                    input.name = "day" + index;

                    input.value = time;

                    input.checked =

                        !schedule ||

                        Boolean(
                            schedule[index]?.includes(time)
                        );

                    input.setAttribute(
                        "aria-label",
                        day + " " + text
                    );

                    label.append(
                        input,
                        " " + text
                    );

                    row.append(label);

                }

                $("hours").append(row);

            });

        });

    }

    // ======================================
    // SAVE WEEKLY AVAILABILITY
    // ======================================

    function saveHours(event) {

        event.preventDefault();

        run(({ user }) => {

            const data = new FormData(
                $("schedule")
            );

            const all = read(HOURS, {});

            const validTimes = times.map(
                pair => pair[0]
            );

            all[user.pid] = Array.from(

                { length: 7 },

                (_, index) =>

                    data.getAll("day" + index)

                        .filter(time =>
                            validTimes.includes(time)
                        )

            );

            save(HOURS, all);

            hoursDirty = false;

            $("saved").textContent =
                "Weekly hours saved successfully.";

            window.dispatchEvent(
                new Event("se-availability-updated")
            );

        });

    }

    // ======================================
    // INITIALIZE PROVIDER DASHBOARD
    // ======================================

    function start() {

        if (!$("panel")) return;

        if ($("panel").dataset.started === "yes") {
            return;
        }

        $("panel").dataset.started = "yes";

        // BUTTON EVENTS

        $("logout").addEventListener(
            "click",
            logout
        );

        $("pause").addEventListener(
            "click",
            toggleListing
        );

        // AVAILABILITY EVENTS

        $("schedule").addEventListener(

            "change",

            () => {

                hoursDirty = true;

                $("saved").textContent =
                    "Unsaved changes";

            }

        );

        $("schedule").addEventListener(
            "submit",
            saveHours
        );

        // ==================================
        // AUTOMATIC DASHBOARD UPDATES
        // ==================================

        window.addEventListener("storage", event => {

            const wasHidden = $("panel").hidden;

            if (

                [
                    DB,
                    BOOK,
                    BLOCKED,
                    THEME,
                    null
                ].includes(event.key)

            ) {

                render();

            }

            // LOAD HOURS AFTER ADMIN APPROVAL

            if (wasHidden && !$("panel").hidden) {

                message("");

                showHours();

                return;

            }

            // REFRESH WORKING HOURS

            if (

                [HOURS, null].includes(event.key) &&

                !$("panel").hidden

            ) {

                if (!hoursDirty) {

                    showHours();

                } else {

                    $("saved").textContent =

                        "Hours changed in another tab. Review before saving.";

                }

            }

        });

        // ==================================
        // CHECK SESSION WHEN RETURNING
        // ==================================

        window.addEventListener("pageshow", event => {

            if (event.persisted) {

                const wasHidden = $("panel").hidden;

                render();

                if (!$("panel").hidden) {

                    if (wasHidden) {
                        message("");
                    }

                    if (wasHidden || !hoursDirty) {
                        showHours();
                    }

                }

            }

        });

        // INITIAL DISPLAY

        render();

        if (!$("panel").hidden) {

            showHours();

        }

    }

    // ======================================
    // WAIT FOR HTML TO LOAD
    // ======================================

    if (document.readyState === "loading") {

        document.addEventListener(

            "DOMContentLoaded",

            start,

            { once: true }

        );

    } else {

        start();

    }

})();