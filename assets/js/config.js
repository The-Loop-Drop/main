/*
  THE LOOP DROP — site settings
  ---------------------------------------------------------------
  This is the only code file you should need to edit.
  Everything else (products, prices, drop dates, links) lives in
  the Google Sheet.
*/
window.LOOP_CONFIG = {
  // The long ID in your Google Sheet's address:
  // https://docs.google.com/spreadsheets/d/THIS_PART_IS_THE_ID/edit
  // Leave it blank to use the sample files in /data instead.
  SHEET_ID: "1oN_YSpQIPmkJQm-w2c0tmrD9uZrkVgYr7pfsoWYHAwg",

  // Tab names inside the Google Sheet (must match exactly).
  TABS: { products: "Products", drops: "Drops", settings: "Settings" },

  // Optional backup method: if the sheet ever won't load, use
  // File → Share → Publish to web → (each tab) → CSV, and paste the
  // three links here. These take priority over SHEET_ID.
  PUBLISHED_CSV: { products: "", drops: "", settings: "" },

  // Used by the admin page's photo uploader.
  GITHUB_OWNER: "",          // your GitHub username, e.g. "ashley-loops"
  GITHUB_REPO: "",           // the repository name, e.g. "theloopdrop"
  GITHUB_BRANCH: "main",
  PHOTO_FOLDER: "images/products",

  // Drop times are shown in this time zone.
  TIMEZONE: "America/Chicago",
  TIMEZONE_LABEL: "CT"
};
