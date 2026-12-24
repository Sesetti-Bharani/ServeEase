"use strict";

(function startServeEase() {

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            startServeEase,
            { once: true }
        );
        return;
    }

    const $ = id => document.getElementById(id);
    const find = selector => document.querySelector(selector);

    const form = $("booking-form");

    if (!form || form.dataset.seStarted) return;

    form.dataset.seStarted = "yes";

    // STORAGE KEYS

    const DB = "serveease.accounts.v1";
    const BOOK = "serveeaseBookings";
    const BLOCK = "serveeaseDisabledProviders";
    const HOURS = "serveeaseAvailability";
    const THEME = "serveeaseTheme";
    const UID = "serveease.user.v1";
    const VERSION = "serveease.sessionVersion.v1";

    // DOM ELEMENTS

    const date = $("booking-date");
    const time = $("time-slot");
    const list = $("provider-list");

    const cards = [
        ...document.querySelectorAll(".service-card")
    ];

    const logout = find(".navbar .login_btn");

    // HELPER FUNCTIONS

    const reduced = () =>
        window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;

    const money = n =>
        "₹" + Number(n).toLocaleString("en-IN");

    const details = p =>
        [p.service, p.city]
            .filter(Boolean)
            .join(" · ");

    function make(tag, cls = "", text = "") {

        const el = document.createElement(tag);

        el.className = cls;
        el.textContent = text;

        return el;
    }

    function button(cls, text, fn) {

        const el = make("button", cls, text);

        el.type = "button";
        el.addEventListener("click", fn);

        return el;
    }

    function option(select, value, label) {

        const el = make("option", "", label);

        el.value = String(value);

        select.append(el);
    }

    function go(id) {

        $(id)?.scrollIntoView({

            behavior: reduced()
                ? "instant"
                : "smooth"

        });
    }

    // TOAST NOTIFICATIONS

    const notices = make(
        "div",
        "premium-toast-container"
    );

    document.body.append(notices);

    function toast(text, error = false) {

        const el = make(
            "div",
            "premium-toast",
            text
        );

        el.setAttribute(
            "role",
            error ? "alert" : "status"
        );

        if (error) {

            el.style.background = "#b91c1c";

        }

        while (notices.children.length >= 3) {

            notices.firstElementChild.remove();

        }

        notices.append(el);

        setTimeout(() => el.remove(), 5000);
    }

    // SAMPLE SERVICE PROVIDERS

    const samples = new Map([

        [1, "Rahul Sharma", "Plumbing", 299, 4.8, 5, 0],

        [2, "Ravi Kumar", "Plumbing", 399, 4.9, 7, 2],

        [3, "Amit Kumar", "Electrical", 349, 4.9, 7, 3],

        [4, "Anil Verma", "Electrical", 299, 4.6, 4, 5],

        [5, "Neha Sharma", "Cleaning", 499, 4.8, 4, 1],

        [6, "Priya Singh", "Cleaning", 599, 4.9, 6, 4],

        [7, "Suresh Kumar", "AC Repair", 599, 4.7, 5, 8],

        [8, "Arjun Singh", "AC Repair", 699, 4.8, 8, 6],

        [9, "Manoj Verma", "Painting", 999, 4.8, 6, 10],

        [10, "Deepak Kumar", "Painting", 1299, 4.9, 9, 11],

        [11, "Kiran Devi", "Carpentry", 399, 4.7, 5, 7],

        [12, "Meena Singh", "Carpentry", 499, 4.9, 7, 9]

    ].map(([id, name, service, price, rating, years, avatar]) => [

        id,

        {
            name,
            service,
            price,
            rating,
            years,
            avatar
        }

    ]));

    let providers = [];
    let active = "Plumbing";
    let selected = null;
    let directoryError = false;

    // LOAD APPROVED PROVIDERS

    function readProviders() {

        const db = JSON.parse(
            localStorage.getItem(DB)
        );

        const ids = JSON.parse(
            localStorage.getItem(BLOCK) ?? "[]"
        );

        if (

            !Array.isArray(db?.users) ||
            !Array.isArray(ids)

        ) {

            throw new Error(
                "Missing or invalid ServeEase account data."
            );

        }

        const blocked = new Set(ids.map(Number));

        const visible = new Map();

        for (const u of db.users) {

            // IGNORE NON-PROVIDERS AND PAUSED LISTINGS

            if (

                u?.role !== "provider" ||
                u.paused

            ) {

                continue;

            }

            // ADMIN APPROVAL VERIFICATION

            const approval = u.approval ??

                (u.sample === true
                    ? "approved"
                    : "pending");

            if (approval !== "approved") {

                continue;

            }

            const id = Number(u.pid);

            // IGNORE DISABLED PROVIDERS

            if (

                !Number.isSafeInteger(id) ||
                id < 1 ||
                blocked.has(id)

            ) {

                continue;

            }

            const sample = u.sample === true
                ? samples.get(id)
                : null;

            const name = String(
                u.name ?? sample?.name ?? ""
            ).trim();

            const service = String(
                u.service ?? sample?.service ?? ""
            ).trim();

            const city = String(
                u.city ?? ""
            ).trim();

            const price = Number(
                u.fee ?? sample?.price
            );

            const years = Number(
                u.years ?? sample?.years ?? 0
            );

            if (

                !name ||
                !service ||
                !Number.isFinite(price) ||
                price < 0

            ) {

                continue;

            }

            visible.set(id, {

                id,

                name,

                service,

                city,

                price,

                years: Number.isFinite(years) &&
                years >= 0 ? years : 0,

                rating: sample?.rating ?? 0,

                avatar: sample?.avatar,

                photo: u.photo || "",

                sample: Boolean(sample)

            });

        }

        return [...visible.values()];

    }

    // SMART SEARCH KEYWORDS

    const keywords = {

        plumbing:
            "plumber plumbers tap pipe leak faucet",

        electrical:
            "electrician electricians switch wiring",

        cleaning:
            "cleaner cleaners housekeeping maid",

        "ac repair":
            "air conditioner air conditioning cooling",

        painting:
            "painter painters paint",

        carpentry:
            "carpenter carpenters furniture woodwork",

        nutrition:
            "nutritionist nutritionists dietitian dietician diet"

    };

    const aliases = service =>
        keywords[service.toLowerCase()] || "";

    // HOMEPAGE SEARCH BAR

    const host =
        find(".hero-content") || $("home");

    const box =
        host.querySelector(".search") ||
        make("div", "search");

    if (!box.parentElement) {

        host.append(box);

    }

    const input =
        $("search") || make("input");

    input.id = "search";

    input.type = "search";

    input.placeholder = "Service, name or city";

    input.setAttribute(
        "aria-label",
        "Search by service, name or city"
    );

    input.setAttribute(
        "aria-controls",
        "se-provider-results"
    );

    if (!input.parentElement) {

        box.prepend(input);

    }

    const searchBtn =

        $("searchBtn") ||

        box.querySelector("button") ||

        make("button", "search_btn", "Search");

    searchBtn.id = "searchBtn";

    searchBtn.type = "button";

    if (!searchBtn.parentElement) {

        box.append(searchBtn);

    }

    // SEARCH RESULTS CONTAINER

    const directory = make(
        "div",
        "se-directory"
    );

    const count = make(
        "strong",
        "se-count"
    );

    const results = make(
        "div",
        "se-results"
    );

    results.id = "se-provider-results";

    results.setAttribute(
        "role",
        "region"
    );

    results.setAttribute(
        "aria-label",
        "Service providers"
    );

    count.setAttribute(
        "role",
        "status"
    );

    directory.append(count, results);

    box.after(directory);

    // LIVE SEARCH FUNCTION

    function search(focusFirst = false) {

        const query = input.value
            .trim()
            .toLowerCase();

        results.replaceChildren();

        count.textContent = "";

        directory.hidden = !query;

        // HIDE RESULTS UNTIL CUSTOMER TYPES

        if (!query) {

            cards.forEach(card => {

                card.hidden = false;

            });

            return;

        }

        const words = query.split(/\s+/);

        const matches = (...parts) => {

            const text = parts
                .join(" ")
                .toLowerCase();

            return words.every(word =>

                text.includes(word)

            );

        };

        const services = new Set();

        for (const p of providers) {

            if (!matches(

                p.name,

                p.service,

                p.city,

                aliases(p.service)

            )) {

                continue;

            }

            services.add(
                p.service.toLowerCase()
            );

            const row = button(

                "se-result",

                "",

                () => selectProvider(p)

            );

            const info = make("span");

            info.append(

                make("strong", "", p.name),

                make("small", "", details(p))

            );

            row.append(

                info,

                make(
                    "b",
                    "",
                    money(p.price) + " →"
                )

            );

            results.append(row);

        }

        // FILTER SERVICE CATEGORIES

        const relevant = cards.filter(card => {

            const s = card.dataset.service || "";

            return services.has(

                s.toLowerCase()

            ) || matches(

                s,

                aliases(s),

                card.textContent

            );

        });

        cards.forEach(card => {

            card.hidden =

                relevant.length > 0 &&

                !relevant.includes(card);

        });

        const n = results.children.length;

        count.textContent = directoryError

            ? "Could not load providers. Sign in again."

            : n

                ? "Matching providers (" + n + ")"

                : "No matches. Try another name, service or city.";

        results.scrollTop = 0;

        if (focusFirst) {

            (results.firstElementChild || input).focus();

        }

    }

    // SEARCH EVENTS

    function runSearch(e) {

        e.preventDefault();

        search(true);

    }

    function clearSearch() {

        input.value = "";

        search();

        input.focus();

    }

    input.addEventListener("input", () => {

        search();

    });

    searchBtn.addEventListener(

        "click",

        runSearch

    );

    input.form?.addEventListener(

        "submit",

        runSearch

    );

    input.addEventListener("keydown", e => {

        if (e.isComposing) return;

        if (

            e.key === "Enter" ||

            e.key === "ArrowDown"

        ) {

            runSearch(e);

        }

        if (e.key === "Escape") {

            e.preventDefault();

            clearSearch();

        }

    });

    results.addEventListener("keydown", e => {

        const row = e.target.closest(".se-result");

        if (!row) return;

        if (e.key === "Escape") {

            clearSearch();

        }

        if (

            e.key === "ArrowDown" ||

            e.key === "ArrowUp"

        ) {

            e.preventDefault();

            if (e.key === "ArrowDown") {

                row.nextElementSibling?.focus();

            } else {

                (row.previousElementSibling || input).focus();

            }

        }

    });

    // PROVIDER SORTING

    const sort = make(

        "select",

        "provider-sort"

    );

    sort.setAttribute(

        "aria-label",

        "Sort providers"

    );

    option(sort, "default", "Sort providers");

    option(sort, "price-low", "Price: Low to High");

    option(sort, "price-high", "Price: High to Low");

    option(sort, "rating", "Highest Rating");

    option(sort, "experience", "Most Experienced");

    list.before(sort);

    // DISPLAY PROVIDERS

    function displayProviders() {

        const rows = providers.filter(

            p => p.service === active

        );

        if (sort.value === "price-low") {

            rows.sort((a, b) => a.price - b.price);

        }

        if (sort.value === "price-high") {

            rows.sort((a, b) => b.price - a.price);

        }

        if (sort.value === "rating") {

            rows.sort((a, b) => b.rating - a.rating);

        }

        if (sort.value === "experience") {

            rows.sort((a, b) => b.years - a.years);

        }

        $("providers").querySelector("h2").textContent =

            active + " Providers";

        list.replaceChildren();

        if (!rows.length) {

            list.append(

                make(

                    "p",

                    "empty-message",

                    directoryError

                        ? "Could not load providers. Sign in again."

                        : "No listed providers for this service."

                )

            );

        }

        for (const p of rows) {

            const card = make(

                "div",

                "provider-card"

            );

            // REGISTERED PROVIDER PHOTO

            if (

                /^data:image\/(png|jpeg|webp);base64,/i.test(

                    p.photo

                )

            ) {

                const img = make(

                    "img",

                    "provider-photo"

                );

                img.src = p.photo;

                img.alt = p.name;

                img.style.objectFit = "cover";

                img.style.backgroundImage = "none";

                card.append(img);

            } else if (Number.isInteger(p.avatar)) {

                // SAMPLE PROVIDER PHOTO

                const photo = make(

                    "div",

                    "provider-photo"

                );

                photo.setAttribute(

                    "aria-hidden",

                    "true"

                );

                const x =

                    (p.avatar % 4) * 100 / 3;

                const y =

                    Math.floor(p.avatar / 4) * 50;

                photo.style.backgroundPosition =

                    x + "% " + y + "%";

                card.append(photo);

            }

            // BOOKING BUTTON

            const picked = selected?.id === p.id;

            const book = button(

                "book-btn",

                picked ? "Selected ✓" : "Book Now",

                () => selectProvider(p)

            );

            book.setAttribute(

                "aria-pressed",

                String(picked)

            );

            card.append(

                make("h3", "", p.name),

                make("p", "", details(p)),

                make(

                    "p",

                    "",

                    p.sample

                        ? "⭐ " + p.rating.toFixed(1) + " / 5"

                        : "New provider"

                ),

                make(

                    "p",

                    "",

                    "Experience: " + p.years + " years"

                ),

                make(

                    "p",

                    "price",

                    money(p.price) + " / visit"

                ),

                make(

                    "span",

                    "available",

                    p.sample

                        ? "Demo profile"

                        : "Registered profile"

                ),

                book

            );

            list.append(card);

        }

    }
    // PROVIDER SORTING EVENT

    sort.addEventListener(
        "change",
        displayProviders
    );

    // SERVICE CATEGORY BUTTONS

    cards.forEach(card => {

        card.querySelector("button")?.addEventListener(
            "click",
            () => {

                active = card.dataset.service;

                displayProviders();

                go("providers");

            }
        );

    });

    // VERIFY PROVIDER DETAILS

    function same(a, b) {

        return (

            a.id === b.id &&
            a.name === b.name &&
            a.service === b.service &&
            a.price === b.price &&
            a.city === b.city

        );

    }

    function stillListed(p) {

        try {

            return readProviders().some(
                current => same(current, p)
            );

        } catch {

            return false;

        }

    }

    // SET SELECTED PROVIDER

    function setSelection(p) {

        selected = p;

        $("selected-service").value =
            p?.service || "";

        $("selected-provider").value =
            p?.name || "";

    }

    // SELECT PROVIDER

    function selectProvider(p) {

        if (!stillListed(p)) {

            syncDirectory();

            return toast(
                "Listing changed. Please choose again.",
                true
            );

        }

        active = p.service;

        setSelection(p);

        displayProviders();

        updateSlots();

        toast(p.name + " selected.");

        go("booking");

    }

    // REFRESH PROVIDER DIRECTORY

    function syncDirectory() {

        try {

            providers = readProviders();

            directoryError = false;

        } catch (err) {

            console.error(err);

            providers = [];

            directoryError = true;

        }

        // CHECK WHETHER SELECTED PROVIDER
        // IS STILL AVAILABLE

        if (selected) {

            const current = providers.find(
                p => same(p, selected)
            );

            if (!current) {

                toast(
                    "Listing changed. Please choose again.",
                    true
                );

            }

            setSelection(current || null);

        }

        if (

            providers.length &&

            !providers.some(
                p => p.service === active
            )

        ) {

            active = providers[0].service;

        }

        search();

        displayProviders();

        updateSlots();

        window.dispatchEvent(
            new Event("serveease:providers")
        );

    }

    // BOOKING TIME SLOTS

    const slots = new Map([

        ["09:00", "9 AM - 11 AM"],

        ["11:00", "11 AM - 1 PM"],

        ["14:00", "2 PM - 4 PM"],

        ["16:00", "4 PM - 6 PM"]

    ]);

    // BOOKING SUMMARY

    const summary = make(
        "div",
        "premium-summary"
    );

    summary.setAttribute(
        "aria-live",
        "polite"
    );

    form.before(summary);

    function updateSummary() {

        summary.replaceChildren(
            make("h3", "", "Booking Summary")
        );

        if (!selected) {

            summary.append(

                make(
                    "p",
                    "",
                    "Select a service provider first."
                )

            );

            return;

        }

        summary.append(

            make(
                "p",
                "",
                "Service: " + selected.service
            ),

            make(
                "p",
                "",
                "Provider: " + selected.name
            ),

            make(
                "p",
                "",
                "Visit charge: " +
                money(selected.price)
            ),

            make(
                "p",
                "",
                "Date: " +
                (date.value || "Not selected")
            ),

            make(
                "p",
                "",
                "Time: " +
                (slots.get(time.value) || "Not selected")
            )

        );

    }

    // GET TODAY'S DATE

    function today() {

        const now = new Date();

        const pad = n =>
            String(n).padStart(2, "0");

        return [

            now.getFullYear(),

            pad(now.getMonth() + 1),

            pad(now.getDate())

        ].join("-");

    }

    // PREVENT BOOKINGS IN THE PAST

    function past(day, slot) {

        const value = new Date(
            day + "T" + slot + ":00"
        ).getTime();

        return (

            !Number.isFinite(value) ||

            value <= Date.now()

        );

    }

    // LOAD BOOKINGS AND WORKING HOURS

    function availability() {

        try {

            const rows = JSON.parse(
                localStorage.getItem(BOOK) ?? "[]"
            );

            const hours = JSON.parse(
                localStorage.getItem(HOURS) ?? "{}"
            );

            if (

                !Array.isArray(rows) ||

                rows.some(b => b?.id == null)

            ) {

                return null;

            }

            if (

                !hours ||

                typeof hours !== "object" ||

                Array.isArray(hours)

            ) {

                return null;

            }

            return { rows, hours };

        } catch {

            return null;

        }

    }

    // CHECK PROVIDER AVAILABILITY

    function taken(data, id, day, slot) {

        if (!data) return true;

        const schedule = data.hours[id];

        // CHECK PROVIDER'S WEEKLY WORKING HOURS

        if (schedule !== undefined) {

            const weekday = new Date(
                day + "T00:00:00"
            ).getDay();

            const times = schedule?.[weekday];

            if (

                !Array.isArray(times) ||

                !times.includes(slot)

            ) {

                return true;

            }

        }

        // PREVENT DUPLICATE BOOKINGS

        return data.rows.some(b =>

            Number(b.providerId) === id &&

            b.date === day &&

            b.time === slot &&

            !["cancelled", "rejected"].includes(

                String(b.status).toLowerCase()

            )

        );

    }

    // UPDATE AVAILABLE TIME SLOTS

    function updateSlots() {

        date.min = today();

        const data = availability();

        for (const opt of time.options) {

            if (!opt.value) continue;

            const expired =

                date.value &&

                past(date.value, opt.value);

            const busy =

                selected &&

                date.value &&

                taken(

                    data,

                    selected.id,

                    date.value,

                    opt.value

                );

            opt.disabled = Boolean(
                expired || busy
            );

            opt.textContent =

                slots.get(opt.value) +

                (

                    expired

                        ? " - Past"

                        : busy

                            ? " - Unavailable"

                            : ""

                );

        }

        if (time.selectedOptions[0]?.disabled) {

            time.value = "";

        }

        updateSummary();

    }

    // CUSTOMER BOOKING HISTORY

    function drawBookings() {

        window.SEcustomer?.draw?.();

    }

    // DATE AND TIME EVENTS

    date.addEventListener(
        "change",
        updateSlots
    );

    time.addEventListener(
        "change",
        updateSummary
    );

    window.addEventListener(
        "se-bookings-updated",
        updateSlots
    );

    window.addEventListener(
        "se-availability-updated",
        updateSlots
    );

    // SUBMIT BOOKING FORM

    form.addEventListener("submit", e => {

        e.preventDefault();

        // CHECK SELECTED PROVIDER

        if (!selected) {

            go("providers");

            return toast(
                "Choose a provider first.",
                true
            );

        }

        // VERIFY CUSTOMER SESSION

        const owner =
            window.SEcustomer?.current?.();

        if (!owner?.id) {

            return toast(
                "Check customer.js and sign in as a customer.",
                true
            );

        }

        // GET CUSTOMER CONTACT DETAILS

        const fullname =
            $("fullname").value.trim();

        const phone =
            $("phone").value.trim();

        const address =
            $("address").value.trim();

        // VALIDATE CUSTOMER DETAILS

        if (fullname.length < 2) {

            return toast(
                "Enter your full name.",
                true
            );

        }

        if (!/^\d{10}$/.test(phone)) {

            return toast(
                "Enter a valid 10-digit phone number.",
                true
            );

        }

        if (!address) {

            return toast(
                "Enter your service address.",
                true
            );

        }

        // VALIDATE BOOKING DATE AND TIME

        if (

            !date.value ||

            !slots.has(time.value) ||

            past(date.value, time.value)

        ) {

            updateSlots();

            return toast(
                "Choose a future time slot.",
                true
            );

        }

        // VERIFY PROVIDER APPROVAL AGAIN

        if (!stillListed(selected)) {

            syncDirectory();

            return toast(
                "This provider is no longer available.",
                true
            );

        }

        // LOAD LATEST AVAILABILITY

        const data = availability();

        if (!data) {

            return toast(
                "Could not read bookings or working hours.",
                true
            );

        }

        // CHECK WHETHER SLOT IS ALREADY BOOKED

        if (

            taken(

                data,

                selected.id,

                date.value,

                time.value

            )

        ) {

            updateSlots();

            drawBookings();

            return toast(
                "That slot is unavailable. Choose another.",
                true
            );

        }

        // CREATE BOOKING OBJECT

        const booking = {

            id: window.crypto?.randomUUID?.() ||

                Date.now() + "-" + Math.random(),

            customerId: owner.id,

            fullname,

            phone,

            address,

            providerId: selected.id,

            provider: selected.name,

            service: selected.service,

            price: selected.price,

            date: date.value,

            time: time.value,

            timeLabel: slots.get(time.value),

            status: "Pending",

            createdAt: new Date().toISOString()

        };

        // SAVE BOOKING

        try {

            localStorage.setItem(

                BOOK,

                JSON.stringify([
                    booking,
                    ...data.rows
                ])

            );

        } catch {

            return toast(
                "Could not save this booking in your browser.",
                true
            );

        }

        // RESET BOOKING FORM

        form.reset();

        setSelection(null);

        displayProviders();

        updateSlots();

        // UPDATE NOTIFICATION BELL

        window.dispatchEvent(
            new Event("se-bookings-updated")
        );

        // UPDATE CUSTOMER BOOKING HISTORY

        drawBookings();

        toast(
            "Demo booking saved successfully!"
        );

        go("bookings");

    });

    // =====================================
    // SERVICE COST ESTIMATOR
    // =====================================

    function setupEstimator() {

        const service = $("estimate-service");

        const provider = $("estimate-provider");

        const book = $("estimate-book");

        const message = $("estimate-message");

        const fields = [

            "estimate-hours",

            "estimate-rate",

            "estimate-materials"

        ].map($);

        const outputs = [

            "estimated-visit",

            "estimated-labour",

            "estimated-materials",

            "estimated-total"

        ].map($);

        // VERIFY ESTIMATOR ELEMENTS

        if (![

            service,

            provider,

            book,

            message,

            ...fields,

            ...outputs

        ].every(Boolean)) return;

        // INDIAN CURRENCY FORMAT

        const currency = new Intl.NumberFormat(

            "en-IN",

            {

                style: "currency",

                currency: "INR"

            }

        );

        // CALCULATE SERVICE COST

        function calculate() {

            const p = providers.find(

                item => item.id ===
                    Number(provider.value)

            );

            const [hours, rate, materials] =

                fields.map(
                    el => Number(el.value)
                );

            // CALCULATE LABOUR COST

            const labour = hours * rate;

            // CALCULATE TOTAL COST

            const total =

                (p?.price || 0) +

                labour +

                materials;

            // VALIDATE ESTIMATOR INPUTS

            const valid =

                p &&

                Number.isFinite(total) &&

                [hours, rate, materials].every(
                    n => Number.isFinite(n) && n >= 0
                ) &&

                fields.every(
                    el => el.checkValidity()
                );

            book.disabled = !valid;

            message.textContent = valid

                ? ""

                : "Choose a listed provider and enter valid costs.";

            const values = [

                p?.price,

                labour,

                materials,

                total

            ];

            // DISPLAY CALCULATED VALUES

            outputs.forEach((el, i) => {

                el.textContent = valid

                    ? currency.format(values[i])

                    : "—";

            });

            return valid ? p : null;

        }

        // LOAD APPROVED PROVIDERS
        // INTO ESTIMATOR

        function loadOptions() {

            const previous = provider.value;

            const rows = providers.filter(

                p => p.service === service.value

            );

            provider.replaceChildren();

            rows.forEach(p => {

                option(

                    provider,

                    p.id,

                    p.name + " - " +
                    money(p.price)

                );

            });

            if (

                rows.some(

                    p => String(p.id) === previous

                )

            ) {

                provider.value = previous;

            }

            if (!rows.length) {

                option(

                    provider,

                    "",

                    "No listed providers"

                );

            }

            calculate();

        }

        // REFRESH ESTIMATOR CATEGORIES

        function refresh() {

            const previous = service.value;

            const categories = new Set(

                providers.map(
                    p => p.service
                )

            );

            service.replaceChildren();

            categories.forEach(s => {

                option(service, s, s);

            });

            if (categories.has(previous)) {

                service.value = previous;

            }

            loadOptions();

        }

        // ESTIMATOR EVENTS

        service.addEventListener(

            "change",

            loadOptions

        );

        provider.addEventListener(

            "change",

            calculate

        );

        fields.forEach(el => {

            el.addEventListener(

                "input",

                calculate

            );

        });

        // PREVENT DEFAULT FORM SUBMISSION

        $("estimate-form")?.addEventListener(

            "submit",

            e => e.preventDefault()

        );

        // CONTINUE TO BOOKING

        book.addEventListener("click", () => {

            const p = calculate();

            if (p) {

                selectProvider(p);

            }

        });

        // UPDATE ESTIMATOR WHEN PROVIDERS CHANGE

        window.addEventListener(

            "serveease:providers",

            refresh

        );

        refresh();

    }
    // =====================================
    // DARK MODE
    // =====================================

    function applyTheme() {

        const dark =
            localStorage.getItem(THEME) === "dark";

        document.body.classList.toggle(
            "premium-dark",
            dark
        );

        const themeButton = $("se-theme");

        if (themeButton) {

            themeButton.textContent =
                dark ? "☀️" : "🌙";

            themeButton.setAttribute(
                "aria-label",
                dark ? "Enable light mode" : "Enable dark mode"
            );

        }

    }

    function setupTheme() {

        const nav = find(".navbar nav");

        if (!nav) return;

        const themeButton = button(
            "theme-toggle",
            "🌙",
            () => {

                const dark =
                    localStorage.getItem(THEME) === "dark";

                localStorage.setItem(
                    THEME,
                    dark ? "light" : "dark"
                );

                applyTheme();

            }
        );

        themeButton.id = "se-theme";

        themeButton.title = "Change theme";

        nav.append(themeButton);

        applyTheme();

    }

    // =====================================
    // CUSTOMER PROFILE AND SETTINGS
    // =====================================

    function setupProfile() {

        const owner =
            window.SEcustomer?.current?.();

        const nav = find(".navbar nav");

        if (!owner || !nav) return;

        const version =
            sessionStorage.getItem(VERSION);

        const displayKey =
            "serveeaseDisplayName." +
            version + "." + owner.id;

        const languageKey =
            "serveeaseLanguage";

        const account = make(
            "div",
            "account-menu"
        );

        account.id = "se-account";

        const accountButton = button(
            "account-toggle",
            "👤 " + owner.name,
            () => {

                menu.hidden = !menu.hidden;

                accountButton.setAttribute(
                    "aria-expanded",
                    String(!menu.hidden)
                );

            }
        );

        accountButton.setAttribute(
            "aria-expanded",
            "false"
        );

        const menu = make(
            "div",
            "account-dropdown"
        );

        menu.hidden = true;

        const dashboard = make(
            "a",
            "",
            "My Dashboard"
        );

        dashboard.href = "customer.html";

        const bookingHistory = make(
            "a",
            "",
            "My Bookings"
        );

        bookingHistory.href = "#bookings";

        bookingHistory.onclick = () => {

            menu.hidden = true;

            accountButton.setAttribute(
                "aria-expanded",
                "false"
            );

        };

        // SETTINGS DIALOG

        const dialog = document.createElement(
            "dialog"
        );

        dialog.id = "se-dialog";

        dialog.className = "settings-dialog";

        dialog.innerHTML = `

            <div class="settings-content">

                <h2>Account Settings</h2>

                <p id="se-account-id"></p>

                <form id="se-settings-form">

                    <label for="se-display-name">
                        Display Name
                    </label>

                    <input
                        id="se-display-name"
                        type="text"
                        minlength="2"
                        maxlength="60"
                        required
                    >

                    <label for="se-settings-theme">
                        Appearance
                    </label>

                    <select id="se-settings-theme">

                        <option value="light">
                            Light Mode
                        </option>

                        <option value="dark">
                            Dark Mode
                        </option>

                    </select>

                    <label for="se-settings-language">
                        Language
                    </label>

                    <select id="se-settings-language">

                        <option value="en">
                            English
                        </option>

                        <option value="hi">
                            हिन्दी
                        </option>

                        <option value="te">
                            తెలుగు
                        </option>

                    </select>

                    <div class="settings-actions">

                        <button
                            type="button"
                            id="se-close-settings"
                            class="secondary-btn">

                            Cancel

                        </button>

                        <button
                            type="submit"
                            class="primary-btn">

                            Save Settings

                        </button>

                    </div>

                </form>

            </div>

        `;

        document.body.append(dialog);

        // OPEN SETTINGS

        const settings = button(
            "",
            "Settings",
            () => {

                menu.hidden = true;

                accountButton.setAttribute(
                    "aria-expanded",
                    "false"
                );

                $("se-account-id").textContent =
                    "Account ID: " + owner.id;

                $("se-display-name").value =

                    localStorage.getItem(displayKey) ||

                    owner.name;

                $("se-settings-theme").value =

                    localStorage.getItem(THEME) === "dark"

                        ? "dark"

                        : "light";

                $("se-settings-language").value =

                    localStorage.getItem(languageKey) ||

                    "en";

                dialog.showModal();

            }
        );

        // LOGOUT OPTION

        const signout = button(
            "",
            "Logout",
            logoutCustomer
        );

        menu.append(

            dashboard,

            bookingHistory,

            settings,

            signout

        );

        account.append(
            accountButton,
            menu
        );

        nav.append(account);

        // CLOSE SETTINGS

        $("se-close-settings").onclick = () => {

            dialog.close();

        };

        // SAVE ACCOUNT SETTINGS

        $("se-settings-form").onsubmit = e => {

            e.preventDefault();

            const name =
                $("se-display-name").value.trim();

            if (name.length < 2) {

                return toast(
                    "Enter a valid display name.",
                    true
                );

            }

            const theme =
                $("se-settings-theme").value;

            const language =
                $("se-settings-language").value;

            if (

                !["light", "dark"].includes(theme) ||

                !["en", "hi", "te"].includes(language)

            ) {

                return toast(
                    "Invalid settings.",
                    true
                );

            }

            try {

                localStorage.setItem(
                    displayKey,
                    name
                );

                localStorage.setItem(
                    THEME,
                    theme
                );

                localStorage.setItem(
                    languageKey,
                    language
                );

                accountButton.textContent =
                    "👤 " + name;

                applyTheme();

                drawBookings();

                // SYNCHRONIZE LANGUAGE SELECTOR
                // WITH LANGUAGE.JS

                const selector = $("se-language");

                if (selector) {

                    selector.value = language;

                    selector.dispatchEvent(
                        new Event("change", {
                            bubbles: true
                        })
                    );

                }

                dialog.close();

                toast(
                    "Settings saved successfully."
                );

            } catch (error) {

                console.error(error);

                toast(
                    "Could not save settings.",
                    true
                );

            }

        };

        // CLOSE ACCOUNT MENU WHEN CLICKING OUTSIDE

        document.addEventListener("click", e => {

            if (!account.contains(e.target)) {

                menu.hidden = true;

                accountButton.setAttribute(
                    "aria-expanded",
                    "false"
                );

            }

        });

        // CLOSE ACCOUNT MENU WITH ESCAPE

        document.addEventListener("keydown", e => {

            if (e.key === "Escape") {

                menu.hidden = true;

                accountButton.setAttribute(
                    "aria-expanded",
                    "false"
                );

            }

        });

        // PREFILL CUSTOMER NAME

        const fullname = $("fullname");

        if (fullname && !fullname.value) {

            fullname.value =
                localStorage.getItem(displayKey) ||
                owner.name;

        }

    }

    // =====================================
    // CUSTOMER LOGOUT
    // =====================================

    function logoutCustomer() {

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

    if (logout) {

        logout.addEventListener(
            "click",
            logoutCustomer
        );

    }

    // =====================================
    // CONTACT FORM
    // =====================================

    function setupContact() {

        const contact = $("contact-form");

        if (!contact) return;

        const name = $("contact-name");

        const email = $("contact-email");

        const subject = $("contact-subject");

        const message = $("contact-message");

        const count = $("character-count");

        const response = $("contact-response");

        const submit = $("contact-submit");

        if (![

            name,

            email,

            subject,

            message,

            count,

            response,

            submit

        ].every(Boolean)) return;

        // CHARACTER COUNTER

        function updateCount() {

            count.textContent =

                message.value.length +

                " / 500";

        }

        message.maxLength = 500;

        message.addEventListener(
            "input",
            updateCount
        );

        updateCount();

        // COPY CONTACT MESSAGE

        contact.addEventListener(
            "submit",
            async e => {

                e.preventDefault();

                if (!contact.reportValidity()) {
                    return;
                }

                if (

                    !name.value.trim() ||

                    !message.value.trim()

                ) {

                    response.textContent =
                        "Please complete all fields.";

                    return;

                }

                const text = [

                    "ServeEase Support Request",

                    "",

                    "Name: " + name.value.trim(),

                    "Email: " + email.value.trim(),

                    "Subject: " + subject.value,

                    "",

                    "Message:",

                    message.value.trim()

                ].join("\n");

                submit.disabled = true;

                try {

                    if (!navigator.clipboard) {

                        throw new Error(
                            "Clipboard unavailable."
                        );

                    }

                    await navigator.clipboard.writeText(
                        text
                    );

                    response.textContent =

                        "Message copied. You can paste it into an email.";

                    toast(
                        "Support message copied."
                    );

                    contact.reset();

                    updateCount();

                } catch {

                    response.textContent =

                        "Automatic copying is unavailable. Copy your message manually.";

                    toast(
                        "Could not access clipboard.",
                        true
                    );

                } finally {

                    submit.disabled = false;

                }

            }
        );

    }

    // =====================================
    // FAQ ACCORDION
    // =====================================

    function setupFAQ() {

        const items = [

            ...document.querySelectorAll(
                ".faq-item"
            )

        ];

        items.forEach(item => {

            item.addEventListener(
                "toggle",
                () => {

                    if (!item.open) return;

                    items.forEach(other => {

                        if (other !== item) {

                            other.open = false;

                        }

                    });

                }
            );

        });

    }

    // =====================================
    // SCROLL PROGRESS BAR
    // =====================================

    function setupScrollProgress() {

        const progress = make(
            "div",
            "scroll-progress"
        );

        progress.setAttribute(
            "aria-hidden",
            "true"
        );

        Object.assign(progress.style, {

            position: "fixed",

            top: "0",

            left: "0",

            height: "3px",

            width: "0%",

            background: "var(--primary, #a34f2d)",

            zIndex: "9999",

            pointerEvents: "none"

        });

        document.body.append(progress);

        function update() {

            const root =
                document.documentElement;

            const total =

                root.scrollHeight -

                window.innerHeight;

            const percentage = total > 0

                ? window.scrollY / total * 100

                : 0;

            progress.style.width =

                Math.max(
                    0,
                    Math.min(100, percentage)
                ) + "%";

        }

        window.addEventListener(
            "scroll",
            update,
            { passive: true }
        );

        window.addEventListener(
            "resize",
            update
        );

        update();

    }

    // =====================================
    // BACK TO TOP BUTTON
    // =====================================

    function setupBackToTop() {

        const top = button(

            "scroll-top",

            "↑",

            () => {

                window.scrollTo({

                    top: 0,

                    behavior: reduced()
                        ? "instant"
                        : "smooth"

                });

            }

        );

        top.setAttribute(
            "aria-label",
            "Back to top"
        );

        top.title = "Back to top";

        Object.assign(top.style, {

            position: "fixed",

            bottom: "24px",

            right: "24px",

            width: "45px",

            height: "45px",

            borderRadius: "50%",

            border: "none",

            background: "var(--primary, #a34f2d)",

            color: "#ffffff",

            fontSize: "22px",

            cursor: "pointer",

            zIndex: "900"

        });

        document.body.append(top);

        function update() {

            top.hidden = window.scrollY < 450;

        }

        window.addEventListener(
            "scroll",
            update,
            { passive: true }
        );

        update();

    }

    // =====================================
    // SCROLL REVEAL ANIMATIONS
    // =====================================

    function setupAnimations() {

        if (

            reduced() ||

            !("IntersectionObserver" in window)

        ) return;

        const elements =

            document.querySelectorAll(

                ".service-card, " +

                ".step-card, " +

                ".faq-item, " +

                ".estimate-section, " +

                ".contact-section"

            );

        const observer = new IntersectionObserver(

            entries => {

                entries.forEach(entry => {

                    if (!entry.isIntersecting) {
                        return;
                    }

                    const el = entry.target;

                    if (typeof el.animate === "function") {

                        el.animate(

                            [

                                {

                                    opacity: 0.3,

                                    transform: "translateY(20px)"

                                },

                                {

                                    opacity: 1,

                                    transform: "translateY(0)"

                                }

                            ],

                            {

                                duration: 450,

                                easing: "ease-out"

                            }

                        );

                    }

                    observer.unobserve(el);

                });

            },

            {

                threshold: 0.12

            }

        );

        elements.forEach(el => {

            observer.observe(el);

        });

    }

    // =====================================
    // BOOKING FORM LIVE VALIDATION
    // =====================================

    function setupValidation() {

        const phone = $("phone");

        const fullname = $("fullname");

        const address = $("address");

        if (phone) {

            phone.addEventListener(
                "input",
                () => {

                    phone.value = phone.value

                        .replace(/\D/g, "")

                        .slice(0, 10);

                    phone.setCustomValidity(

                        phone.value &&

                        phone.value.length !== 10

                            ? "Enter a 10-digit phone number."

                            : ""

                    );

                }
            );

        }

        if (fullname) {

            fullname.addEventListener(
                "input",
                () => {

                    fullname.setCustomValidity(

                        fullname.value &&

                        fullname.value.trim().length < 2

                            ? "Enter your full name."

                            : ""

                    );

                }
            );

        }

        if (address) {

            address.addEventListener(
                "input",
                () => {

                    address.setCustomValidity(

                        address.value &&

                        !address.value.trim()

                            ? "Enter your service address."

                            : ""

                    );

                }
            );

        }

        form.addEventListener("reset", () => {

            [phone, fullname, address]

                .filter(Boolean)

                .forEach(el => {

                    el.setCustomValidity("");

                });

        });

    }

    // =====================================
    // BOOK AGAIN FEATURE
    // =====================================

    function restoreProvider() {

        const params = new URLSearchParams(
            location.search
        );

        const id = Number(
            params.get("provider")
        );

        if (

            !Number.isSafeInteger(id) ||

            id < 1

        ) return;

        const provider = providers.find(

            p => p.id === id

        );

        if (provider) {

            selectProvider(provider);

        } else {

            toast(

                "This provider is no longer available. Please choose another.",

                true

            );

        }

        // REMOVE PROVIDER PARAMETER
        // WITHOUT RELOADING PAGE

        params.delete("provider");

        const query = params.toString();

        history.replaceState(

            null,

            "",

            location.pathname +

            (query ? "?" + query : "") +

            location.hash

        );

    }

    // =====================================
    // AUTOMATIC DATA SYNCHRONIZATION
    // =====================================

    window.addEventListener(
        "storage",
        event => {

            // VERIFY CUSTOMER SESSION
            // WHEN ADMIN CHANGES ACCOUNTS

            if (

                event.key === DB ||

                event.key === null

            ) {

                const owner =
                    window.SEcustomer?.current?.();

                if (!owner) return;

            }

            // REFRESH APPROVED PROVIDERS

            if (

                [

                    DB,

                    BLOCK,

                    null

                ].includes(event.key)

            ) {

                syncDirectory();

            }

            // REFRESH BOOKINGS AND AVAILABILITY

            if (

                [

                    BOOK,

                    HOURS,

                    null

                ].includes(event.key)

            ) {

                updateSlots();

                drawBookings();

            }

            // REFRESH DARK MODE

            if (

                event.key === THEME ||

                event.key === null

            ) {

                applyTheme();

            }

        }
    );

    // UPDATE BOOKING HISTORY AFTER CHANGES

    window.addEventListener(

        "se-bookings-updated",

        () => {

            updateSlots();

            drawBookings();

        }

    );

    // REFRESH WHEN RETURNING TO THE PAGE

    window.addEventListener(
        "pageshow",
        event => {

            if (!event.persisted) return;

            const owner =
                window.SEcustomer?.current?.();

            if (!owner) return;

            syncDirectory();

            updateSlots();

            drawBookings();

            applyTheme();

        }
    );

    // =====================================
    // INITIALIZE SERVEEASE
    // =====================================

    function initialize() {

        const owner =
            window.SEcustomer?.current?.();

        if (!owner) {

            return;

        }

        try {

            date.min = today();

            // LOAD PROVIDERS

            syncDirectory();

            // LOAD CUSTOMER BOOKINGS

            drawBookings();

            // INITIALIZE ESTIMATOR

            setupEstimator();

            // INITIALIZE THEME

            setupTheme();

            // INITIALIZE CUSTOMER PROFILE

            setupProfile();

            // INITIALIZE CONTACT FORM

            setupContact();

            // INITIALIZE FAQ

            setupFAQ();

            // INITIALIZE ANIMATIONS

            setupAnimations();

            // INITIALIZE SCROLL FEATURES

            setupScrollProgress();

            setupBackToTop();

            // INITIALIZE FORM VALIDATION

            setupValidation();

            // RESTORE BOOK AGAIN PROVIDER

            restoreProvider();

            // UPDATE BOOKING SUMMARY

            updateSlots();

            console.log(
                "ServeEase initialized successfully."
            );

        } catch (error) {

            console.error(

                "ServeEase initialization failed:",

                error

            );

            toast(

                "Some features could not load. Check the browser console.",

                true

            );

        }

    }

    initialize();

})();