"use strict";

window.SEcustomer ??= (() => {

 const $ = id => document.getElementById(id);

 // ===================================
 // STORAGE KEYS
 // ===================================

 const DB = "serveease.accounts.v1";
 const BOOK = "serveeaseBookings";
 const UID = "serveease.user.v1";
 const VER = "serveease.sessionVersion.v1";
 const THEME = "serveeaseTheme";

 // BOOKING STATUS

 const active = [
  "Pending",
  "Confirmed",
  "On the Way",
  "In Progress"
 ];

 const past = [
  "Completed",
  "Cancelled",
  "Rejected"
 ];

 const canCancel = b =>
     ["Pending", "Confirmed"].includes(b.status);

 let leaving = false;

 // ===================================
 // VERIFY CUSTOMER LOGIN
 // ===================================

 function current() {

  if (leaving) return null;

  try {

   const id = sessionStorage.getItem(UID);

   const version = sessionStorage.getItem(VER);

   const db = JSON.parse(
       localStorage.getItem(DB)
   );

   const user = db?.users?.find(u =>

       u?.id === id &&
       u.role === "customer"
   );

   if (
       id &&
       user &&
       db.generation &&
       String(db.generation) === version &&
       sessionStorage.getItem(
           "serveeaseDemoLogin"
       ) === "yes"
   ) {

    // SAVED PROFILE NAME

    const key =
        "serveeaseDisplayName." +
        version + "." + id;

    const name =
        localStorage.getItem(key)?.trim() ||
        user.name;

    return {
     id,
     name,
     city: user.city
    };
   }

  } catch {

   console.error(
       "Could not read the ServeEase session."
   );
  }

  // REDIRECT TO LOGIN

  leaving = true;

  document.body.hidden = true;

  const pid = Number(
      new URLSearchParams(
          location.search
      ).get("provider")
  );

  const next =
      Number.isSafeInteger(pid) && pid > 0
          ? "&provider=" + pid
          : "";

  location.replace(
      "login.html?role=customer" + next
  );

  return null;
 }

 // ===================================
 // READ SAVED BOOKINGS
 // ===================================

 function read() {

  const rows = JSON.parse(
      localStorage.getItem(BOOK) ?? "[]"
  );

  if (!Array.isArray(rows)) {

   throw new Error(
       "Invalid booking data."
   );
  }

  return rows;
 }

 // ===================================
 // CUSTOMER LOGOUT
 // ===================================

 function logout() {

  leaving = true;

  document.body.hidden = true;

  const keys = [
   UID,
   VER,
   "serveeaseRole",
   "serveeaseDemoLogin"
  ];

  for (const key of keys) {

   sessionStorage.removeItem(key);
  }

  location.replace("login.html");
 }

 // ===================================
 // CANCEL BOOKING
 // ===================================

 function cancel(booking) {

  if (!confirm("Cancel this booking?")) {
   return;
  }

  const user = current();

  if (!user) return;

  if (user.id !== booking.customerId) {
   return draw();
  }

  try {

   const rows = read();

   // CHECK BOOKING OWNERSHIP

   const matches = rows.filter(b =>

       b?.customerId === user.id &&
       b.id === booking.id
   );

   // CHECK CURRENT STATUS

   if (
       matches.length !== 1 ||
       !canCancel(matches[0])
   ) {

    draw();

    alert(
        "This booking is no longer available for cancellation."
    );

    return;
   }

   matches[0].status = "Cancelled";

   localStorage.setItem(
       BOOK,
       JSON.stringify(rows)
   );

  } catch {

   alert(
       "Could not save the cancellation. Please try again."
   );

   return;
  }

  // REFRESH BOOKINGS

  draw();

  // UPDATE NOTIFICATIONS AND TIME SLOTS

  window.dispatchEvent(
      new Event("se-bookings-updated")
  );
 }

 // ===================================
 // CREATE HTML ELEMENTS
 // ===================================

 function make(tag, text, className = "") {

  const el = document.createElement(tag);

  el.className = className;

  el.textContent = text;

  return el;
 }

 // ===================================
 // CREATE BOOKING CARD
 // ===================================

 function bookingCard(b) {

  const card = document.createElement("article");

  card.className = "booking-card";

  // SERVICE AND PROVIDER NAME

  const title = [
   b.service,
   b.provider
  ].filter(Boolean).join(" · ");

  // BOOKING DETAILS

  const details = [
   b.date,
   b.timeLabel || b.time
  ];

  // PRICE

  if (
      b.price != null &&
      b.price !== "" &&
      Number.isFinite(Number(b.price))
  ) {

   details.push(
       "₹" + Number(b.price).toLocaleString("en-IN")
   );
  }

  // BOOKING STATUS

  const status = String(
      b.status || "Status unavailable"
  );

  const css = status
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");

  card.append(

      make(
          "h3",
          title || "Service booking"
      ),

      make(
          "p",
          details.filter(Boolean).join(" · ")
      ),

      make(
          "span",
          status,
          "status " + css
      )
  );

  // ===================================
  // CANCEL BUTTON
  // ===================================

  if (
      canCancel(b) &&
      b.id != null &&
      b.id !== ""
  ) {

   const button = make(
       "button",
       "Cancel Booking",
       "cancel-btn"
   );

   button.type = "button";

   button.style.display = "block";

   button.onclick = () => cancel(b);

   card.append(button);
  }

  // ===================================
  // BOOK AGAIN BUTTON
  // ===================================

  if (past.includes(b.status)) {

   const pid = Number(b.providerId);

   const valid =
       Number.isSafeInteger(pid) &&
       pid > 0;

   const link = make(

       "a",

       valid
           ? "Book Again"
           : "Find a Service",

       "book-btn"
   );

   link.href = valid

       ? "index.html?provider=" +
       pid + "#booking"

       : "index.html#services";

   card.append(link);
  }

  return card;
 }

 // ===================================
 // DISPLAY CUSTOMER BOOKINGS
 // ===================================

 function draw() {

  const user = current();

  const list = $("booking-list");

  if (!user || !list) return;

  const info = $("customer-info");

  const filter =
      $("history-filter")?.value || "all";

  // CUSTOMER INFORMATION

  const profile = [
   user.name,
   user.id,
   user.city
  ].filter(Boolean);

  let rows;

  try {

   // ONLY CURRENT CUSTOMER'S BOOKINGS

   rows = read().filter(b =>

       b?.customerId === user.id
   );

  } catch {

   if (info) {
    info.textContent = profile.join(" · ");
   }

   list.replaceChildren(

       make(
           "p",
           "Could not load your bookings.",
           "empty-message"
       )
   );

   return;
  }

  // ACTIVE BOOKINGS

  const ongoing = rows.filter(b =>

      active.includes(b.status)
  );

  // COMPLETED / CANCELLED / REJECTED

  const history = rows.filter(b =>

      past.includes(b.status)
  );

  // DISPLAY CUSTOMER SUMMARY

  if (info) {

   profile.push(

       ongoing.length + " active",

       history.length + " past"
   );

   info.textContent = profile.join(" · ");
  }

  // FILTER BOOKINGS

  const visible = filter === "active"

      ? ongoing

      : filter === "past"

          ? history

          : rows;

  // DISPLAY BOOKING CARDS

  if (visible.length) {

   list.replaceChildren(
       ...visible.map(bookingCard)
   );

  } else {

   const text = !rows.length

       ? "No bookings yet."

       : filter === "active"

           ? "No active bookings."

           : "No past bookings.";

   list.replaceChildren(

       make(
           "p",
           text,
           "empty-message"
       )
   );
  }
 }

 // ===================================
 // INITIALIZE CUSTOMER DASHBOARD
 // ===================================

 function start() {

  const filter = $("history-filter");

  const exit = $("customer-logout");

  // FILTER CHANGE

  if (filter) {

   filter.onchange = draw;
  }

  // LOGOUT BUTTON

  if (exit) {

   exit.onclick = logout;
  }

  // DASHBOARD SETTINGS
  // app.js handles homepage updates.

  if ($("customer-info")) {

   // DARK MODE

   const theme = () => {

    try {

     document.body.classList.toggle(

         "premium-dark",

         localStorage.getItem(THEME) === "dark"
     );

    } catch {}
   };

   theme();

   // AUTOMATIC UPDATES FROM OTHER TABS

   window.addEventListener("storage", e => {

    if (
        e.key === THEME ||
        e.key === null
    ) {

     theme();
    }

    if (
        [DB, BOOK, null].includes(e.key) ||

        e.key?.startsWith(
            "serveeaseDisplayName."
        )
    ) {

     draw();
    }
   });

   // CHECK LOGIN WHEN RETURNING

   window.addEventListener("pageshow", e => {

    if (e.persisted) {

     theme();

     draw();
    }
   });
  }

  draw();
 }

 // ===================================
 // START AFTER HTML LOADS
 // ===================================

 if (document.readyState === "loading") {

  document.addEventListener(
      "DOMContentLoaded",
      start,
      { once: true }
  );

 } else {

  start();
 }

 // AVAILABLE TO APP.JS AND ALERTS.JS

 return {
  current,
  draw
 };

})();