-- Green Core VW (research reference, WoW: Forever, interface 16001)
-- Records a note at the player's position, lists the notes for the current map, shows one with the
-- game's own map pin, deletes one, and exports all notes as text to copy into the browser workspace.
-- Notes are kept in GCVW_DB, which the game saves to WTF/Account/<ACCOUNT>/SavedVariables/GreenCoreVW.lua
-- on logout, /reload or exit. Positions are fractions (0..1) of the map image: x right, y down.

local addonName, ns = ...
ns = ns or {}

local FORMAT, FLAVOR = "green-core-vw/forever-notes@1", "forever"
local lastList = {}   -- what /gcvw last listed, so "go 2" and "del 2" mean the same rows the player saw

local function say(msg) print("|cff4fa3ffGreen Core VW:|r " .. msg) end

local function cleanTitle(s)
  s = tostring(s or ""):gsub("[%c]", " "):gsub("^%s+", ""):gsub("%s+$", "")
  if #s > 200 then s = s:sub(1, 200) end
  return s
end

local function round4(v) return math.floor(v * 10000 + 0.5) / 10000 end

function ns.initDB()
  if type(GCVW_DB) ~= "table" or GCVW_DB.version ~= 1 or type(GCVW_DB.notes) ~= "table" then
    if GCVW_DB ~= nil then say("Saved notes had an unknown layout and were set aside in GCVW_DB_unreadable.") ; GCVW_DB_unreadable = GCVW_DB end
    GCVW_DB = { version = 1, seq = 0, notes = {} }
  end
  GCVW_DB.seq = tonumber(GCVW_DB.seq) or 0
end

-- Where is the player? Returns map, x, y. x and y are nil when the game gives no position (dungeons,
-- some islands, loading screens, transports). map is nil when the game cannot say which map it is.
function ns.where()
  local map = C_Map.GetBestMapForUnit("player")
  if not map then return nil end
  local pos = C_Map.GetPlayerMapPosition(map, "player")
  if not pos then return map end
  local x, y = pos:GetXY()
  if not x or not y or x < 0 or x > 1 or y < 0 or y > 1 then return map end
  return map, round4(x), round4(y)
end

function ns.add(title)
  local map, x, y = ns.where()
  if not map then say("Cannot tell which map you are on, so nothing was saved. Try again outside.") return nil end
  GCVW_DB.seq = GCVW_DB.seq + 1
  local note = { id = ("gcvw:%d-%d"):format(time(), GCVW_DB.seq), map = map, x = x, y = y,
                 title = cleanTitle(title) ~= "" and cleanTitle(title) or "Note", text = "", at = time() }
  table.insert(GCVW_DB.notes, note)
  local info = C_Map.GetMapInfo(map)
  if x then say(("Saved \"%s\" at %.1f, %.1f in %s."):format(note.title, x * 100, y * 100, info and info.name or map))
  else say(("Saved \"%s\" in %s without an exact spot: the game gives no position here."):format(note.title, info and info.name or map)) end
  return note
end

function ns.list()
  local map, px, py = ns.where()
  wipe(lastList)
  if not map then say("Cannot tell which map you are on.") return lastList end
  for _, n in ipairs(GCVW_DB.notes) do if n.map == map then table.insert(lastList, n) end end
  if px then
    local function d(n) return n.x and ((n.x - px) ^ 2 + (n.y - py) ^ 2) or math.huge end
    table.sort(lastList, function(a, b) return d(a) < d(b) end)
  end
  if #lastList == 0 then say("No notes on this map. Add one with /gcvw add <title>.") end
  for i, n in ipairs(lastList) do
    say(("%d. %s%s"):format(i, n.title, n.x and ("  (%.1f, %.1f)"):format(n.x * 100, n.y * 100) or "  (no exact spot)"))
  end
  return lastList
end

local function pick(arg)
  local n = lastList[tonumber(arg or "")]
  if not n then say("Use a number from the last /gcvw list.") end
  return n
end

function ns.go(arg)
  local n = pick(arg); if not n then return false end
  if not n.x then say("That note has no exact spot to show.") return false end
  if not C_Map.CanSetUserWaypointOnMap(n.map) then say("The game does not allow a map pin on this map.") return false end
  C_Map.SetUserWaypoint(UiMapPoint.CreateFromCoordinates(n.map, n.x, n.y))
  C_SuperTrack.SetSuperTrackedUserWaypoint(true)
  say(("Map pin set: %s."):format(n.title))
  return true
end

function ns.del(arg)
  local n = pick(arg); if not n then return false end
  for i, m in ipairs(GCVW_DB.notes) do
    if m == n then table.remove(GCVW_DB.notes, i) ; wipe(lastList) ; say(("Deleted \"%s\". List again before using numbers."):format(n.title)) return true end
  end
  return false
end

-- JSON in the interchange format the browser workspace reads (vw-core.mjs readDocument).
local function jstr(s)
  return '"' .. tostring(s):gsub('[%c"\\]', function(c)
    local m = { ['"'] = '\\"', ['\\'] = '\\\\', ['\n'] = '\\n', ['\r'] = '\\r', ['\t'] = '\\t' }
    return m[c] or ("\\u%04x"):format(c:byte())
  end) .. '"'
end
local function jnum(v) return v and ("%.4f"):format(v):gsub("0+$", ""):gsub("%.$", "") or "null" end

function ns.exportText()
  local rows = {}
  for _, n in ipairs(GCVW_DB.notes) do
    table.insert(rows, ('{"id":%s,"source":"gcvw-addon","uiMapId":%d,"x":%s,"y":%s,"title":%s,"text":%s,"createdAt":%s}'):format(
      jstr(n.id), n.map, jnum(n.x), jnum(n.y), jstr(n.title), jstr(n.text or ""), jstr(date("!%Y-%m-%dT%H:%M:%SZ", n.at))))
  end
  return ('{"format":"%s","flavor":"%s","exportedAt":%s,"notes":[%s]}'):format(FORMAT, FLAVOR,
    jstr(date("!%Y-%m-%dT%H:%M:%SZ")), table.concat(rows, ","))
end

local exportFrame
function ns.showExport()
  if not exportFrame then
    local f = CreateFrame("Frame", "GCVWExportFrame", UIParent, "BackdropTemplate")
    f:SetSize(520, 300) ; f:SetPoint("CENTER") ; f:SetFrameStrata("DIALOG") ; f:EnableMouse(true)
    f:SetBackdrop({ bgFile = "Interface\\DialogFrame\\UI-DialogBox-Background", edgeFile = "Interface\\DialogFrame\\UI-DialogBox-Border",
                    tile = true, tileSize = 32, edgeSize = 32, insets = { left = 8, right = 8, top = 8, bottom = 8 } })
    local close = CreateFrame("Button", nil, f, "UIPanelCloseButton") ; close:SetPoint("TOPRIGHT", -4, -4)
    local hint = f:CreateFontString(nil, "OVERLAY", "GameFontHighlight") ; hint:SetPoint("TOPLEFT", 16, -16)
    hint:SetText("Press Ctrl+C to copy, then paste into the workspace.")
    local scroll = CreateFrame("ScrollFrame", nil, f, "UIPanelScrollFrameTemplate")
    scroll:SetPoint("TOPLEFT", 16, -40) ; scroll:SetPoint("BOTTOMRIGHT", -34, 16)
    local box = CreateFrame("EditBox", nil, scroll) ; box:SetMultiLine(true) ; box:SetMaxLetters(0) ; box:SetFontObject(ChatFontNormal) -- 0 = no limit (verify in game)
    box:SetWidth(460) ; box:SetAutoFocus(true) ; box:SetScript("OnEscapePressed", function() f:Hide() end)
    scroll:SetScrollChild(box) ; f.box = box ; exportFrame = f
  end
  exportFrame.box:SetText(ns.exportText()) ; exportFrame:Show() ; exportFrame.box:SetFocus() ; exportFrame.box:HighlightText()
end

SLASH_GCVW1 = "/gcvw"
SlashCmdList.GCVW = function(msg)
  local cmd, rest = tostring(msg or ""):match("^%s*(%S*)%s*(.-)%s*$")
  cmd = cmd:lower()
  if cmd == "add" then ns.add(rest)
  elseif cmd == "" or cmd == "list" then ns.list()
  elseif cmd == "go" then ns.go(rest)
  elseif cmd == "del" then ns.del(rest)
  elseif cmd == "export" then ns.showExport()
  else say("/gcvw add <title> · /gcvw (list) · /gcvw go <n> · /gcvw del <n> · /gcvw export") end
end

local events = CreateFrame("Frame")
events:RegisterEvent("ADDON_LOADED")
events:SetScript("OnEvent", function(_, _, name) if name == addonName then ns.initDB() ; events:UnregisterEvent("ADDON_LOADED") end end)

return ns
