/* =========================================================
   MIRA 2027 MANAGEMENT COMMAND CENTER
   SUPABASE DATA LAYER
========================================================= */

const SUPABASE_URL =
  "https://idjqecwlttvhutgqhngc.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_arNQ_a4KfGnjBskKUcCs2w_Yhueu1gr";


/* =========================================================
   INTERNAL SESSION
========================================================= */

let MIRA_SESSION = null;


/* =========================================================
   HELPERS
========================================================= */

function supabaseHeaders(extra = {}) {

  const headers = {
    "apikey": SUPABASE_PUBLISHABLE_KEY,
    "Content-Type": "application/json",
    ...extra
  };

  if (MIRA_SESSION?.access_token) {
    headers["Authorization"] =
      `Bearer ${MIRA_SESSION.access_token}`;
  } else {
    headers["Authorization"] =
      `Bearer ${SUPABASE_PUBLISHABLE_KEY}`;
  }

  return headers;
}


async function supabaseFetch(path, options = {}) {

  const response = await fetch(
    `${SUPABASE_URL}${path}`,
    {
      ...options,
      headers: supabaseHeaders(options.headers || {})
    }
  );

  const text = await response.text();

  let data = null;

  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!response.ok) {

    let message =
      data?.message ||
      data?.error_description ||
      data?.error ||
      text ||
      `Supabase error ${response.status}`;

    throw new Error(message);
  }

  return data;
}


/* =========================================================
   AUTH
========================================================= */

async function signIn(email, password) {

  const response = await fetch(
    `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
    {
      method: "POST",
      headers: {
        "apikey": SUPABASE_PUBLISHABLE_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        email,
        password
      })
    }
  );

  const data = await response.json();

  if (!response.ok) {

    throw new Error(
      data?.error_description ||
      data?.msg ||
      data?.message ||
      "Sign-in failed"
    );
  }

  MIRA_SESSION = data;

  localStorage.setItem(
    "mira2027_session",
    JSON.stringify(data)
  );

  return data;
}


async function signOut() {

  try {

    if (MIRA_SESSION?.access_token) {

      await fetch(
        `${SUPABASE_URL}/auth/v1/logout`,
        {
          method: "POST",
          headers: {
            "apikey": SUPABASE_PUBLISHABLE_KEY,
            "Authorization":
              `Bearer ${MIRA_SESSION.access_token}`
          }
        }
      );
    }

  } catch (e) {

    console.warn("Logout request failed:", e);

  } finally {

    MIRA_SESSION = null;

    localStorage.removeItem("mira2027_session");
  }
}


async function getUser() {

  if (!MIRA_SESSION?.access_token) {
    return null;
  }

  try {

    return await supabaseFetch(
      "/auth/v1/user",
      {
        method: "GET"
      }
    );

  } catch (e) {

    console.warn("Could not load user:", e);

    return null;
  }
}


/* =========================================================
   ROLE
========================================================= */

async function getRole(userId) {

  if (!userId) {
    return "viewer";
  }

  try {

    const rows = await select(
      "bp_users",
      "role",
      `user_id=eq.${encodeURIComponent(userId)}`
    );

    if (rows && rows.length) {

      return rows[0].role || "viewer";

    }

  } catch (e) {

    console.warn("Could not load user role:", e);

  }

  return "viewer";
}


/* =========================================================
   DATABASE SELECT
========================================================= */

async function select(
  table,
  columns = "*",
  filter = ""
) {

  let url =
    `/rest/v1/${table}?select=${encodeURIComponent(columns)}`;

  if (filter) {
    url += `&${filter}`;
  }

  return await supabaseFetch(
    url,
    {
      method: "GET"
    }
  );
}


/* =========================================================
   DATABASE UPSERT
========================================================= */

async function upsert(
  table,
  rows,
  conflictColumn
) {

  return await supabaseFetch(
    `/rest/v1/${table}?on_conflict=${encodeURIComponent(conflictColumn)}`,
    {
      method: "POST",

      headers: {
        "Prefer": "resolution=merge-duplicates,return=minimal"
      },

      body: JSON.stringify(rows)
    }
  );
}


/* =========================================================
   AUDIT LOG
========================================================= */

async function audit(
  action,
  description
) {

  try {

    const user = await getUser();

    const payload = {
      action: action,
      description: description,
      user_id: user?.id || null,
      user_email: user?.email || null,
      created_at: new Date().toISOString()
    };

    await supabaseFetch(
      "/rest/v1/bp_audit",
      {
        method: "POST",

        headers: {
          "Prefer": "return=minimal"
        },

        body: JSON.stringify(payload)
      }
    );

  } catch (e) {

    /*
      Audit failure should not prevent
      the actual budget from being saved.
    */

    console.warn(
      "Audit log failed:",
      e.message
    );
  }
}


/* =========================================================
   SESSION RESTORE
========================================================= */

function restoreSession() {

  try {

    const saved =
      localStorage.getItem("mira2027_session");

    if (saved) {

      MIRA_SESSION =
        JSON.parse(saved);

    }

  } catch (e) {

    console.warn(
      "Could not restore Mira session:",
      e
    );

    MIRA_SESSION = null;

  }
}


/* =========================================================
   MIRA DATABASE API
========================================================= */

const MiraDB = {

  isConfigured() {

    return Boolean(
      SUPABASE_URL &&
      SUPABASE_PUBLISHABLE_KEY
    );

  },

  select,

  upsert,

  signIn,

  signOut,

  getUser,

  getRole,

  audit

};


/* =========================================================
   INITIALISE
========================================================= */

restoreSession();


console.log(
  "Mira 2027 Supabase layer loaded."
);

window.MiraDB = MiraDB;
