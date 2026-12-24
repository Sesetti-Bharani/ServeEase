"use strict";

(function startAlerts() {

 // =====================================
 // WAIT FOR HTML TO LOAD
 // =====================================

 if (document.readyState === "loading") {

  document.addEventListener(

      "DOMContentLoaded",

      startAlerts,

      { once: true }
  );

  return;
 }

 // =====================================
 // DOM ELEMENTS
 // =====================================

 const nav =
     document.querySelector(".navbar nav");

 const bookings =
     document.getElementById("booking-list");

 // Prevent duplicate notification bells

 if (
     !nav ||
     document.getElementById("se-bell")
 ) {
  return;
 }

 // =====================================
 // CHECK CUSTOMER LOGIN
 // =====================================

 if (
     typeof window.SEcustomer?.current !== "function"
 ) {

  console.error(
      "Load customer.js before alerts.js"
  );

  return;
 }

 const user = window.SEcustomer.current();

 if (!user) return;

 // =====================================
 // STORAGE KEYS
 // =====================================

 const bookKey = "serveeaseBookings";

 const versionKey =
     "serveease.sessionVersion.v1";

 const version =
     sessionStorage.getItem(versionKey);

 const readKey =

     "serveease.read." +

     version +

     "." +

     user.id;

 // =====================================
 // CREATE NOTIFICATION BELL
 // =====================================

 const bell = document.createElement("button");

 bell.id = "se-bell";

 bell.type = "button";

 bell.title = "Booking notifications";

 bell.setAttribute(
     "aria-haspopup",
     "dialog"
 );

 bell.setAttribute(
     "aria-controls",
     "se-alerts"
 );

 bell.innerHTML = `

        <svg width="23"
             height="23"
             viewBox="0 0 24 24"
             fill="none"
             stroke="currentColor"
             stroke-width="1.8"
             stroke-linecap="round"
             stroke-linejoin="round"
             aria-hidden="true">

            <path d="M18 9a6 6 0 0 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8Z"/>

            <path d="M10 20a2.3 2.3 0 0 0 4 0"/>

        </svg>
    `;

 // PLACE BELL BEFORE PROFILE BUTTON

 const profile =

     nav.querySelector("#se-account") ||

     nav.querySelector(".login_btn");

 if (profile) {

  profile.before(bell);

 } else {

  nav.append(bell);
 }

 // =====================================
 // CREATE NOTIFICATION POPUP
 // =====================================

 const panel = document.createElement("dialog");

 panel.id = "se-alerts";

 panel.setAttribute(

     "aria-labelledby",

     "se-alert-title"
 );

 panel.innerHTML = `

        <form method="dialog">

            <h2 id="se-alert-title">

                Notifications

            </h2>

            <button type="submit"
                    aria-label="Close notifications"
                    autofocus>

                ×

            </button>

        </form>

        <p role="status"></p>

        <ul></ul>

        <div class="se-actions">

            <button type="button">

                Mark all as read

            </button>

            <a href="customer.html#booking-list">

                My Bookings →

            </a>

        </div>
    `;

 document.body.append(panel);

 // =====================================
 // NOTIFICATION ELEMENTS
 // =====================================

 const list = panel.querySelector("ul");

 const info = panel.querySelector("p");

 const mark = panel.querySelector(
     ".se-actions button"
 );

 const keyOf = b =>

     JSON.stringify([

      b.id,

      b.status
     ]);

 let shown = [];

 // =====================================
 // VERIFY SAME CUSTOMER
 // =====================================

 function sameCustomer() {

  return (

      sessionStorage.getItem(versionKey) === version &&

      window.SEcustomer.current()?.id === user.id
  );
 }

 // =====================================
 // READ NOTIFICATION HISTORY
 // =====================================

 function readHistory() {

  try {

   const saved = JSON.parse(

       localStorage.getItem(readKey) || "[]"
   );

   return new Set(

       Array.isArray(saved) ? saved : []
   );

  } catch {

   return new Set();
  }
 }

 // =====================================
 // REFRESH NOTIFICATIONS
 // =====================================

 function refresh() {

  list.replaceChildren();

  shown = [];

  mark.disabled = true;

  delete bell.dataset.count;

  bell.setAttribute(

      "aria-label",

      "Booking notifications"
  );

  // Verify customer session

  if (!sameCustomer()) {

   if (panel.open) {

    panel.close();
   }

   bell.hidden = true;

   info.textContent = "";

   return;
  }

  bell.hidden = false;

  let rows;

  // =================================
  // LOAD CUSTOMER BOOKINGS
  // =================================

  try {

   const all = JSON.parse(

       localStorage.getItem(bookKey) || "[]"
   );

   if (!Array.isArray(all)) {

    throw new Error("Invalid bookings");
   }

   // Show only current customer's bookings

   rows = all.filter(b =>

       b?.customerId === user.id &&

       b.id != null
   );

  } catch {

   info.textContent =

       "Could not load booking updates.";

   return;
  }

  // =================================
  // SORT UNREAD NOTIFICATIONS FIRST
  // =================================

  const seen = readHistory();

  rows.sort((a, b) =>

      Number(seen.has(keyOf(a))) -

      Number(seen.has(keyOf(b)))
  );

  let count = 0;

  // =================================
  // CREATE NOTIFICATION ITEMS
  // =================================

  for (const b of rows) {

   const key = keyOf(b);

   const unread = !seen.has(key);

   shown.push(key);

   const item =
       document.createElement("li");

   const title =
       document.createElement("strong");

   const detail =
       document.createElement("small");

   // Highlight unread notifications

   if (unread) {

    count++;

    item.className = "se-new";
   }

   // Service name and status

   title.textContent =

       (unread ? "New · " : "") +

       (b.service || "Booking") +

       " — " +

       (b.status || "Status unavailable");

   // Provider information

   detail.textContent = [

    b.provider,

    b.date,

    b.timeLabel || b.time

   ].filter(Boolean).join(" · ");

   item.append(title, detail);

   list.append(item);
  }

  // =================================
  // UPDATE NOTIFICATION COUNT
  // =================================

  if (count) {

   bell.dataset.count =

       count > 99 ? "99+" : String(count);
  }

  bell.setAttribute(

      "aria-label",

      "Booking notifications, " +

      count +

      " unread"
  );

  mark.disabled = count === 0;

  // =================================
  // NOTIFICATION STATUS MESSAGE
  // =================================

  if (!rows.length) {

   info.textContent =

       "No booking updates yet.";

  } else if (!count) {

   info.textContent =

       "You're all caught up.";

  } else {

   info.textContent =

       count +

       (
           count === 1

               ? " unread notification"

               : " unread notifications"
       );
  }
 }

 // =====================================
 // OPEN NOTIFICATION POPUP
 // =====================================

 bell.onclick = () => {

  refresh();

  if (!bell.hidden && !panel.open) {

   panel.showModal();
  }
 };

 // =====================================
 // MARK ALL AS READ
 // =====================================

 mark.onclick = () => {

  if (!sameCustomer()) {

   return refresh();
  }

  try {

   localStorage.setItem(

       readKey,

       JSON.stringify(shown)
   );

   refresh();

  } catch {

   info.textContent =

       "Could not save read status.";
  }
 };

 // =====================================
 // OPEN CUSTOMER BOOKINGS
 // =====================================

 panel.querySelector("a").onclick = () => {

  panel.close();
 };

 // =====================================
 // AUTOMATIC BOOKING UPDATES
 // =====================================

 if (bookings) {

  new MutationObserver(refresh).observe(

      bookings,

      {
       childList: true
      }
  );
 }

 window.addEventListener(

     "se-bookings-updated",

     refresh
 );

 // =====================================
 // UPDATES FROM OTHER BROWSER TABS
 // =====================================

 window.addEventListener("storage", event => {

  if ([

   bookKey,

   readKey,

   "serveease.accounts.v1",

   null

  ].includes(event.key)) {

   refresh();
  }
 });

 // =====================================
 // REFRESH WHEN RETURNING TO PAGE
 // =====================================

 window.addEventListener(

     "pageshow",

     refresh
 );

 // =====================================
 // INITIALIZE NOTIFICATIONS
 // =====================================

 refresh();

})();

// =========================================
// END OF SERVEEASE ALERTS.JS
// =========================================