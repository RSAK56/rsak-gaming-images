--[[
RSAK Gaming: "Clip that" hotkey inside OBS.

Adds a hotkey called "RSAK: Clip that" to OBS > Settings > Hotkeys. Pressing it saves a mark on the
admin's Live page (the 35 seconds before the press plus 10 after become a Reel after the stream).

Setup (once):
1. OBS > Tools > Scripts > + > choose this file.
2. In the script's box on the right, paste the link from admin > Live > "Clip that from the keyboard" (Copy).
3. OBS > Settings > Hotkeys > find "RSAK: Clip that" > click the box > press a free key combination
   (OBS shows a warning icon if the combination is already used). OK.
]]

local obs = obslua
local url = ""
local hotkey_id = obs.OBS_INVALID_HOTKEY_ID

local function clip_that(pressed)
  if not pressed then return end
  if url == "" then
    obs.script_log(obs.LOG_WARNING, "RSAK Clip that: paste the link from the admin Live page first.")
    return
  end
  -- curl runs in the background so the stream never waits for the network
  os.execute('curl -s -m 15 "' .. url:gsub('"', '') .. '" >/dev/null 2>&1 &')
  obs.script_log(obs.LOG_INFO, "RSAK Clip that: mark sent")
end

function script_description()
  return "<b>RSAK Gaming: Clip that</b><br>Paste the link from admin &gt; Live &gt; \"Clip that from the keyboard\", " ..
         "then set a key in OBS &gt; Settings &gt; Hotkeys &gt; \"RSAK: Clip that\"."
end

function script_properties()
  local p = obs.obs_properties_create()
  obs.obs_properties_add_text(p, "url", "Clip link", obs.OBS_TEXT_PASSWORD)
  return p
end

function script_update(settings)
  url = obs.obs_data_get_string(settings, "url") or ""
end

function script_load(settings)
  url = obs.obs_data_get_string(settings, "url") or ""
  hotkey_id = obs.obs_hotkey_register_frontend("rsak_clip_that", "RSAK: Clip that", clip_that)
  local saved = obs.obs_data_get_array(settings, "rsak_clip_that_hotkey")
  obs.obs_hotkey_load(hotkey_id, saved)
  obs.obs_data_array_release(saved)
end

function script_save(settings)
  local saved = obs.obs_hotkey_save(hotkey_id)
  obs.obs_data_set_array(settings, "rsak_clip_that_hotkey", saved)
  obs.obs_data_array_release(saved)
end
