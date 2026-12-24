"use strict";

(function startAuth() {

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            startAuth,
            { once: true }
        );
        return;
    }

    const $ = id => document.getElementById(id);
    const card = document.querySelector(".auth-card");

    if (!card || card.dataset.ready) return;

    card.dataset.ready = "yes";

    const DB = "serveease.accounts.v1";
    const params = new URLSearchParams(location.search);
    const role = params.get("role");
    const pid = Number(params.get("provider"));
    const rebook = Number.isSafeInteger(pid) && pid > 0;

    // ===================================
    // ACCOUNT ROLES
    // ===================================

    const roles = {

        customer: [
            "Customer",
            "C",
            "index.html",
            "Find and book home services."
        ],

        provider: [
            "Service Provider",
            "P",
            "provider.html",
            "Manage your services and bookings."
        ],

        admin: [
            "Administrator",
            "A",
            "admin.html",
            "Manage users and service providers."
        ]

    };

    // ===================================
    // DARK MODE
    // ===================================

    try {

        document.body.classList.toggle(
            "premium-dark",
            localStorage.getItem("serveeaseTheme") === "dark"
        );

    } catch {}

    // ===================================
    // ACCOUNT SELECTION PAGE
    // ===================================

    if (!Object.hasOwn(roles, role)) {

        document.title = "Choose an account | ServeEase";

        card.className = "account-picker";

        card.innerHTML = `

        <div class="picker-visual">

            <div class="picker-overlay">

                <div class="picker-brand">
                    Serve<span>Ease</span>
                </div>

                <div class="picker-visual-content">

                    <h2>
                        A little help
                        <br>
                        for every home.
                    </h2>

                    <p>
                        Discover local professionals and
                        manage your home services in one place.
                    </p>

                </div>

            </div>

        </div>

        <div class="picker-content">

            <span class="picker-label">
                GET STARTED
            </span>

            <h1>Welcome back!</h1>

            <p class="picker-description">
                Choose how you would like to use ServeEase.
            </p>

            <a class="picker-option"
               href="login.html?role=customer${rebook ? "&provider=" + pid : ""}">

                <span class="picker-icon customer-icon">

                    <svg width="26"
                         height="26"
                         viewBox="0 0 24 24"
                         fill="none"
                         stroke="currentColor"
                         stroke-width="1.8"
                         aria-hidden="true">

                        <circle cx="12" cy="7" r="4"/>

                        <path d="M4 21v-2a8 6 0 0 1 16 0v2"/>

                    </svg>

                </span>

                <div class="picker-text">

                    <h3>Customer</h3>

                    <p>
                        Find professionals and book services.
                    </p>

                </div>

                <span class="picker-arrow">→</span>

            </a>

            <a class="picker-option"
               href="login.html?role=provider">

                <span class="picker-icon provider-icon">

                    <svg width="26"
                         height="26"
                         viewBox="0 0 24 24"
                         fill="none"
                         stroke="currentColor"
                         stroke-width="1.8"
                         aria-hidden="true">

                        <rect x="3" y="7"
                              width="18" height="14"
                              rx="3"/>

                        <path d="M8 7V4h8v3M3 13h18M10 13v2h4v-2"/>

                    </svg>

                </span>

                <div class="picker-text">

                    <h3>Service Provider</h3>

                    <p>
                        Offer your skills and manage bookings.
                    </p>

                </div>

                <span class="picker-arrow">→</span>

            </a>

            <div class="picker-divider">
                Administration
            </div>

            <a class="picker-admin"
               href="login.html?role=admin">

                <svg width="20"
                     height="20"
                     viewBox="0 0 24 24"
                     fill="none"
                     stroke="currentColor"
                     stroke-width="1.8"
                     aria-hidden="true">

                    <path d="M12 3L20 6V12Q20 18 12 22Q4 18 4 12V6Z M9 12l2 2 4-4"/>

                </svg>

                Administrator Login

                <span>→</span>

            </a>

            <p class="picker-bottom">
                New here? Choose Customer or Service Provider
                to register.
            </p>

        </div>
        `;

        return;

    }

    // ===================================
    // FORM ELEMENTS
    // ===================================

    const [title, prefix, page, description] = roles[role];

    const provider = role === "provider";
    const admin = role === "admin";

    const login = $("login-form");
    const signup = $("register-form");

    const identity = $("login-email");
    const password = $("login-password");

    const newPassword = $("register-password");
    const confirmPassword = $("confirm-password");

    const message = $("auth-message");

    const loginBtn = login.querySelector('[type="submit"]');
    const signupBtn = signup.querySelector('[type="submit"]');

    const services = [
        "Plumbing",
        "Electrical",
        "Cleaning",
        "AC Repair",
        "Painting",
        "Carpentry",
        "Nutrition"
    ];

    // ===================================
    // DISPLAY MESSAGES
    // ===================================

    function notify(text, type = "error") {

        message.className = "auth-message " + type;
        message.textContent = text;

        if (text) {

            message.scrollIntoView({
                block: "nearest"
            });

        }

    }

    // ===================================
    // PROVIDER APPROVAL LOGIC
    // ===================================

    function approvalOf(user) {

        return user.approval ??
            (
                user.sample === true
                    ? "approved"
                    : "pending"
            );

    }

    // ===================================
    // LOCAL DEMO DATABASE
    // ===================================

    function database() {

        const raw = localStorage.getItem(DB);

        if (raw !== null) {

            let db;

            try {

                db = JSON.parse(raw);

            } catch {}

            if (!db?.generation || !Array.isArray(db.users)) {

                throw new Error(
                    "Cannot read saved accounts. No data was replaced."
                );

            }

            return db;

        }

        // DEFAULT ACCOUNTS

        const users = [

            {
                id: "C-1001",
                role: "customer",
                name: "Demo Customer",
                email: "customer@serveease.test",
                sample: true
            },

            {
                id: "A-1001",
                role: "admin",
                name: "Demo Admin",
                email: "admin@serveease.test",
                sample: true
            }

        ];

        // DEFAULT SERVICE PROVIDERS

        const samples = [

            ["Rahul Sharma", "Plumbing", 299, 5],
            ["Ravi Kumar", "Plumbing", 399, 7],

            ["Amit Kumar", "Electrical", 349, 7],
            ["Anil Verma", "Electrical", 299, 4],

            ["Neha Sharma", "Cleaning", 499, 4],
            ["Priya Singh", "Cleaning", 599, 6],

            ["Suresh Kumar", "AC Repair", 599, 5],
            ["Arjun Singh", "AC Repair", 699, 8],

            ["Manoj Verma", "Painting", 999, 6],
            ["Deepak Kumar", "Painting", 1299, 9],

            ["Kiran Devi", "Carpentry", 399, 5],
            ["Meena Singh", "Carpentry", 499, 7]

        ];

        samples.forEach(([name, service, fee, years], i) => {

            const n = i + 1;

            users.push({

                id: "P-" + String(n).padStart(4, "0"),

                pid: n,

                name,
                service,
                fee,
                years,

                role: "provider",

                sample: true,

                email: "provider" +
                    (i ? n : "") +
                    "@serveease.test",

                approval: "approved",

                paused: false,

                photo: "",

                certificate: ""

            });

        });

        const db = {

            generation: String(Date.now()),

            next: 2001,

            users

        };

        localStorage.setItem(
            DB,
            JSON.stringify(db)
        );

        return db;

    }

    // ===================================
    // PASSWORD HASHING
    // ===================================

    async function passwordHash(value, salt) {

        if (!window.crypto?.subtle) {

            throw new Error(
                "Use Live Server on localhost or HTTPS."
            );

        }

        const enc = new TextEncoder();

        const key = await crypto.subtle.importKey(

            "raw",
            enc.encode(value),
            "PBKDF2",
            false,
            ["deriveBits"]

        );

        const bits = await crypto.subtle.deriveBits(

            {
                name: "PBKDF2",
                hash: "SHA-256",
                salt: enc.encode(salt),
                iterations: 600000
            },

            key,
            256

        );

        return Array.from(

            new Uint8Array(bits),

            n => n.toString(16).padStart(2, "0")

        ).join("");

    }

    // ===================================
    // ROLE SPECIFIC LOGIN
    // ===================================

    document.querySelector(".auth-heading p")
        .textContent = description;

    document.querySelector(".demo-buttons")?.remove();

    document.querySelector(".auth-divider")?.remove();

    const back = document.createElement("a");

    back.className = "change-role";

    back.href = "login.html" +
        (rebook ? "?provider=" + pid : "");

    back.textContent = "← Change Account Type";

    card.prepend(back);

    identity.type = "text";

    identity.autocomplete = "username";

    identity.placeholder = "Enter ID or email address";

    password.autocomplete = "current-password";

    document.querySelector('label[for="login-email"]')
        .textContent = "User ID or Email";

    message.setAttribute("role", "status");

    // ===================================
    // HIDE ADMIN REGISTRATION
    // ===================================

    document.querySelector(".auth-tabs").hidden = admin;

    $("register-tab").hidden = admin;

    const roleField = $("register-role");

    if (roleField) {

        roleField.value = role;

        roleField.disabled = true;

        const group = roleField.closest(".form-group");

        if (group) {
            group.hidden = true;
        }

    }

    // ===================================
    // FORGOT PASSWORD LINK
    // ===================================

    if (

        !login.querySelector(".forgot-link") &&

        !login.querySelector('a[href="forgot-password.html"]')

    ) {

        const link = document.createElement("a");

        link.href = "forgot-password.html";

        link.className = "forgot-link";

        link.textContent = "Forgot password?";

        loginBtn.before(link);

    }

    // ===================================
    // ADDITIONAL REGISTRATION FIELDS
    // ===================================

    if (!admin) {

        const fields = document.createElement("div");

        fields.className = "extra-fields";

        fields.innerHTML = `

            <div class="form-group">

                <label for="register-phone">
                    Phone Number
                </label>

                <input id="register-phone"
                       type="tel"
                       inputmode="numeric"
                       pattern="[0-9]{10}"
                       maxlength="10"
                       placeholder="10 digits"
                       required>

            </div>

            <div class="form-group">

                <label for="register-city">
                    ${provider ? "Service Location" : "City / Location"}
                </label>

                <input id="register-city"
                       maxlength="80"
                       placeholder="Enter your city"
                       required>

            </div>
        `;

        // PROVIDER SPECIFIC DETAILS

        if (provider) {

            document.querySelector(
                'label[for="register-name"]'
            ).textContent = "Provider / Business Name";

            fields.insertAdjacentHTML(

                "beforeend",

                `

                <div class="form-group">

                    <label for="provider-service">
                        Service Category
                    </label>

                    <select id="provider-service" required>

                        <option value="">
                            Select your service
                        </option>

                        ${services.map(s => `
                            <option value="${s}">
                                ${s}
                            </option>
                        `).join("")}

                    </select>

                </div>

                <div class="form-group">

                    <label for="provider-experience">
                        Experience in Years
                    </label>

                    <input id="provider-experience"
                           type="number"
                           min="0"
                           max="80"
                           step="1"
                           required>

                </div>

                <div class="form-group">

                    <label for="provider-price">
                        Service Charge (₹)
                    </label>

                    <input id="provider-price"
                           type="number"
                           min="1"
                           step="1"
                           required>

                </div>
                `

            );

            signupBtn.textContent = "Submit application";

            addUploads();

        }

        newPassword.closest(".form-group").before(fields);

    }

    // ===================================
    // PROVIDER DOCUMENT UPLOAD
    // ===================================

    function addUploads() {

        const box = document.createElement("div");

        box.className = "extra-fields";

        box.innerHTML = `

            <small>
                Optional demo images only.
                JPG or PNG, up to 150 KB each.
                Do not upload sensitive personal documents.
            </small>

            <label>

                Profile Photo

                <input type="file"
                       accept="image/jpeg,image/png">

            </label>

            <img id="sePhoto"
                 alt="Profile preview"
                 hidden>

            <label>

                Qualification Certificate

                <input type="file"
                       accept="image/jpeg,image/png">

            </label>

            <img id="seCert"
                 alt="Certificate preview"
                 hidden>

            <small>
                An administrator must approve your
                application before login.
            </small>

        `;

        signupBtn.before(box);

        for (const input of box.querySelectorAll("input")) {

            const image = input.parentElement.nextElementSibling;

            image.style.width = "min(180px, 100%)";

            image.style.borderRadius = "12px";

            function clear() {

                image.onload = image.onerror = null;

                image.hidden = true;

                image.removeAttribute("src");

                input.setCustomValidity("");

            }

            signup.addEventListener("reset", clear);

            input.onchange = () => {

                clear();

                const file = input.files[0];

                if (!file) return;

                if (

                    !["image/jpeg", "image/png"].includes(file.type) ||

                    file.size > 150000

                ) {

                    input.setCustomValidity(
                        "Choose a JPG or PNG up to 150 KB."
                    );

                    input.reportValidity();

                    return;

                }

                input.setCustomValidity(
                    "Please wait for the preview."
                );

                const reader = new FileReader();

                reader.onerror = () => {

                    if (input.files[0] === file) {

                        input.setCustomValidity(
                            "Cannot read this image."
                        );

                    }

                };

                reader.onload = () => {

                    if (input.files[0] !== file) return;

                    image.onerror = () => {

                        input.setCustomValidity(
                            "Invalid image."
                        );

                    };

                    image.onload = () => {

                        image.hidden = false;

                        input.setCustomValidity("");

                    };

                    image.src = reader.result;

                };

                reader.readAsDataURL(file);

            };

        }

    }

    // ===================================
    // SHOW AND HIDE PASSWORD
    // ===================================

    const toggles = card.querySelectorAll(".toggle-password");

    for (const button of toggles) {

        button.type = "button";

        button.onclick = () => {

            const field = $(button.dataset.target);

            if (!field) return;

            field.type = field.type === "password"
                ? "text"
                : "password";

            button.textContent = field.type === "password"
                ? "Show"
                : "Hide";

        };

    }

    // ===================================
    // PASSWORD LENGTH INDICATOR
    // ===================================

    function strength() {

        const n = newPassword.value.length;

        const level = n === 0
            ? 0
            : n < 8
                ? 1
                : n < 12
                    ? 2
                    : 3;

        const bar = $("strength-bar");

        bar.style.width = [0, 30, 65, 100][level] + "%";

        bar.style.background = [

            "transparent",
            "#dc4545",
            "#e88b30",
            "#26965a"

        ][level];

        $("strength-text").textContent = [

            "",
            "Minimum 8 characters",
            "Minimum length reached",
            "Good password length"

        ][level];

    }

    newPassword.oninput = strength;

    // ===================================
    // SWITCH LOGIN AND REGISTER
    // ===================================

    function switchForm(register) {

        register = register && !admin;

        login.hidden = register;

        signup.hidden = !register;

        $("login-tab").classList.toggle(
            "active",
            !register
        );

        $("register-tab").classList.toggle(
            "active",
            register
        );

        const heading = title +
            (register ? " Registration" : " Login");

        document.querySelector(".auth-heading h1")
            .textContent = heading;

        document.title = heading + " | ServeEase";

        for (const field of [

            password,
            newPassword,
            confirmPassword

        ]) {

            field.type = "password";

            field.value = "";

        }

        for (const button of toggles) {

            button.textContent = "Show";

        }

        strength();

        notify("");

    }

    $("login-tab").onclick = () => switchForm(false);

    $("register-tab").onclick = () => switchForm(true);

    // ===================================
    // PREVENT MULTIPLE SUBMISSIONS
    // ===================================

    function busy(value) {

        loginBtn.disabled =
            $("login-tab").disabled = value;

        signupBtn.disabled =
            $("register-tab").disabled = admin || value;

    }

    // ===================================
    // ERROR HANDLING
    // ===================================

    function failure(error) {

        console.error(error);

        notify(

            error.name === "QuotaExceededError"

                ? "Browser storage is full. Try smaller demo images."

                : error.message || "Please try again."

        );

    }

    // ===================================
    // CUSTOMER AND PROVIDER REGISTRATION
    // ===================================

    signup.onsubmit = async event => {

        event.preventDefault();

        if (

            admin ||

            signup.hidden ||

            signupBtn.disabled ||

            !signup.reportValidity()

        ) return;

        const name = $("register-name").value.trim();

        const email = $("register-email")
            .value.trim().toLowerCase();

        const phone = $("register-phone").value.trim();

        const city = $("register-city").value.trim();

        const value = newPassword.value;

        // VALIDATE USER DETAILS

        if (name.length < 2 || !email || !city) {

            return notify(
                "Check your name, email and city."
            );

        }

        if (!/^\d{10}$/.test(phone)) {

            return notify(
                "Enter a 10-digit phone number."
            );

        }

        if (value.length < 8 || !value.trim()) {

            return notify(
                "Use at least 8 characters."
            );

        }

        if (value !== confirmPassword.value) {

            return notify(
                "Passwords do not match."
            );

        }

        const user = {

            name,
            email,
            phone,
            city,
            role

        };

        // ===================================
        // NEW PROVIDER DETAILS
        // ===================================

        if (provider) {

            const service = $("provider-service").value;

            const years = Number(
                $("provider-experience").value
            );

            const fee = Number(
                $("provider-price").value
            );

            if (

                !services.includes(service) ||

                !$("provider-experience").value.trim() ||

                !Number.isSafeInteger(years) ||

                years < 0 ||

                years > 80 ||

                !Number.isSafeInteger(fee) ||

                fee < 1

            ) {

                return notify(
                    "Check the service, years of experience and fee."
                );

            }

            Object.assign(user, {

                service,

                years,

                fee,

                paused: false,

                // IMPORTANT:
                // Self-registered providers require
                // administrator approval.

                approval: "pending",

                photo: $("sePhoto")
                    .getAttribute("src") || "",

                certificate: $("seCert")
                    .getAttribute("src") || ""

            });

        }

        busy(true);

        try {

            const initial = database();

            // HASH PASSWORD

            user.salt = crypto.getRandomValues(
                new Uint8Array(16)
            ).join("-");

            user.hash = await passwordHash(

                value,

                user.salt

            );

            const db = database();

            if (db.generation !== initial.generation) {

                return notify(
                    "Accounts changed. Try again."
                );

            }

            // ===================================
            // CHECK DUPLICATE EMAIL
            // ===================================

            if (db.users.some(u =>

                u.role === role &&

                String(u.email || "")

                    .trim()

                    .toLowerCase() === email

            )) {

                return notify(
                    "This email already has an account for this role."
                );

            }

            // ===================================
            // GENERATE USER ID
            // ===================================

            const n = Number(db.next);

            if (

                !Number.isSafeInteger(n) ||

                n < 1 ||

                !Number.isSafeInteger(n + 1)

            ) {

                return notify(
                    "Invalid account counter. Nothing was changed."
                );

            }

            user.id = prefix + "-" + n;

            if (db.users.some(u =>

                u.id === user.id ||

                (provider && Number(u.pid) === n)

            )) {

                return notify(
                    "Account ID already exists. Nothing was changed."
                );

            }

            if (provider) {

                user.pid = n;

            }

            db.next = n + 1;

            db.users.push(user);

            // SAVE NEW ACCOUNT

            localStorage.setItem(

                DB,

                JSON.stringify(db)

            );

            signup.reset();

            if (roleField) {

                roleField.value = role;

            }

            switchForm(false);

            identity.value = user.id;

            // REGISTRATION SUCCESS MESSAGE

            notify(

                "Save your ID " + user.id + ". " +

                (

                    provider

                        ? "Application submitted. Wait for administrator approval before signing in."

                        : "Account created. You can now sign in."

                ),

                "success"

            );

        } catch (error) {

            failure(error);

        } finally {

            busy(false);

        }

    };

    // ===================================
    // LOGIN AUTHENTICATION
    // ===================================

    login.onsubmit = async event => {

        event.preventDefault();

        if (

            login.hidden ||

            loginBtn.disabled ||

            !login.reportValidity()

        ) return;

        const key = identity.value.trim().toLowerCase();

        const value = password.value;

        const invalid =
            "Incorrect ID, password or account type.";

        if (!key || !value) {

            return notify(invalid);

        }

        busy(true);

        try {

            const db = database();

            // FIND ACCOUNT

            const user = db.users.find(u =>

                u.role === role &&

                [u.id, u.email].some(s =>

                    String(s || "")

                        .trim()

                        .toLowerCase() === key

                )

            );

            if (!user) {

                return notify(invalid);

            }

            // ===================================
            // DEMO ACCOUNT PASSWORDS
            // ===================================

            if (user.sample === true) {

                const demo = provider

                    ? "ProviderDemo" + user.pid + "!"

                    : admin

                        ? "AdminDemo1!"

                        : "CustomerDemo1!";

                if (value !== demo) {

                    return notify(invalid);

                }

            } else if (

                !user.salt ||

                !user.hash ||

                await passwordHash(

                    value,

                    user.salt

                ) !== user.hash

            ) {

                return notify(invalid);

            }

            // ===================================
            // RECHECK ACCOUNT STATUS
            // ===================================

            const latest = database();

            const live = latest.users.find(u =>

                u.id === user.id &&

                u.role === role

            );

            if (

                latest.generation !== db.generation ||

                !live ||

                live.hash !== user.hash ||

                live.salt !== user.salt ||

                live.sample !== user.sample

            ) {

                return notify(
                    "Account changed. Please sign in again."
                );

            }

            // ===================================
            // PROVIDER APPROVAL CHECK
            // ===================================

            if (provider) {

                const status = approvalOf(live);

                // REJECTED PROVIDER

                if (status === "rejected") {

                    return notify(
                        "Application rejected. Contact the administrator."
                    );

                }

                // PENDING PROVIDER

                if (status !== "approved") {

                    return notify(
                        "Waiting for administrator approval."
                    );

                }

                // ONLY APPROVED PROVIDERS
                // CAN CONTINUE TO THE DASHBOARD

            }

            // ===================================
            // SAVE LOGIN SESSION
            // ===================================

            sessionStorage.removeItem(
                "serveeaseDemoLogin"
            );

            sessionStorage.setItem(

                "serveease.user.v1",

                live.id

            );

            sessionStorage.setItem(

                "serveease.sessionVersion.v1",

                String(latest.generation)

            );

            sessionStorage.setItem(

                "serveeaseRole",

                role

            );

            sessionStorage.setItem(

                "serveeaseDemoLogin",

                "yes"

            );

            password.value = "";

            // ===================================
            // REDIRECT TO DASHBOARD
            // ===================================

            location.replace(

                role === "customer" && rebook

                    ? page + "?provider=" + pid + "#booking"

                    : page

            );

        } catch (error) {

            failure(error);

        } finally {

            busy(false);

        }

    };

    // ===================================
    // INITIALIZE
    // ===================================

    busy(false);

    switchForm(false);

})();