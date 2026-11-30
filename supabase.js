const SUPABASE_URL = "https://idjqecwlttvhutgqhngc.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_arNQ_a4KfGnjBskKUcCs2w_Yhueu1gr";

/* ================================
   LOAD INPUTS
================================ */

async function loadFromSupabase() {
  try {
    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/bp_inputs?select=*`,
      {
        method: "GET",
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`
        }
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `Supabase load error: ${response.status} ${errorText}`
      );
    }

    const inputs = await response.json();

    console.log("Mira 2027 inputs loaded:", inputs);

    return inputs;

  } catch (error) {
    console.error("Failed to load Supabase inputs:", error);
    throw error;
  }
}


/* ================================
   SAVE ONE INPUT
================================ */

async function saveInput(inputKey, value, userId = "manual-user") {

  try {

    const payload = {
      input_key: inputKey,
      value: Number(value),
      updated_by: userId
    };

    console.log("Saving to Supabase:", payload);

    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/bp_inputs?on_conflict=input_key`,
      {
        method: "POST",

        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=representation"
        },

        body: JSON.stringify(payload)
      }
    );

    if (!response.ok) {

      const errorText = await response.text();

      throw new Error(
        `Supabase save error: ${response.status} ${errorText}`
      );
    }

    const result = await response.json();

    console.log("Saved to Supabase:", result);

    return result;

  } catch (error) {

    console.error("Failed to save input:", error);

    throw error;
  }
}


/* ================================
   LOAD VALUE BY KEY
================================ */

function getInput(inputs, key) {

  const item = inputs.find(
    row => row.input_key === key
  );

  return item ? Number(item.value) : null;
}


/* ================================
   EXPORT FUNCTIONS
================================ */

window.MIRA_SUPABASE = {
  loadFromSupabase,
  saveInput,
  getInput
};
