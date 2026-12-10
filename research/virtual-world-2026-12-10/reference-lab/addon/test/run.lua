-- Runs GreenCoreVW.lua under plain Lua 5.1 with stubbed game functions.
-- This tests the add-on's own logic only. It does NOT prove the real game client behaves like the stubs.
-- Usage (from reference-lab/addon):  lua5.1 test/run.lua <out-dir>
local out = arg[1] or "."
local failures, n = 0, 0
local function check(name, cond, detail)
  n = n + 1
  if cond then io.write("PASS " .. name, "\n") else failures = failures + 1 ; io.write("FAIL " .. name .. (detail and (" :: " .. tostring(detail)) or ""), "\n") end
end

-- ---------- stubs for the game API (shapes from Forever's generated API docs) ----------
local printed = {}
print_orig = print
function print(...) local t = {} for i = 1, select("#", ...) do t[i] = tostring(select(i, ...)) end table.insert(printed, table.concat(t, " ")) end
local function lastSaid() return printed[#printed] or "" end
local clock = 1796896000
function time() return clock end
date = os.date
function wipe(t) for k in pairs(t) do t[k] = nil end return t end
local world = { map = 1429, pos = { 0.42, 0.65 } }
local waypoint, supertracked
C_Map = {
  GetBestMapForUnit = function(unit) assert(unit == "player") return world.map end,
  GetPlayerMapPosition = function(map, unit)
    if not world.pos or map ~= world.map then return nil end
    local x, y = world.pos[1], world.pos[2]
    return { GetXY = function() return x, y end }
  end,
  GetMapInfo = function(map) return ({ [1429] = { name = "Elwynn Forest" }, [2652] = { name = "Shen'dralas" } })[map] end,
  CanSetUserWaypointOnMap = function(map) return map == 1429 end,
  SetUserWaypoint = function(p) waypoint = p return true end,
}
C_SuperTrack = { SetSuperTrackedUserWaypoint = function(v) supertracked = v end }
UiMapPoint = { CreateFromCoordinates = function(map, x, y) return { uiMapID = map, position = { x = x, y = y } } end }
SlashCmdList = {}
local frames = {}
function CreateFrame() local f = { scripts = {} }
  setmetatable(f, { __index = function() return function() end end })
  f.SetScript = function(self, k, fn) self.scripts[k] = fn end
  table.insert(frames, f) return f end
UIParent = {}

-- ---------- load the add-on as the game would: ("GreenCoreVW", namespace) ----------
local chunk = assert(loadfile("GreenCoreVW/GreenCoreVW.lua"))
local ns = chunk("GreenCoreVW", {})
GCVW_DB = nil                                          -- first run: no saved file yet
frames[1].scripts.OnEvent(frames[1], "ADDON_LOADED", "GreenCoreVW")
check("first load creates an empty store", GCVW_DB and GCVW_DB.version == 1 and #GCVW_DB.notes == 0)

local cmd = SlashCmdList.GCVW
cmd("add   Herb spot by the river  ")
local a = GCVW_DB.notes[1]
check("add saves map, rounded position, trimmed title, id and time",
  a and a.map == 1429 and a.x == 0.42 and a.y == 0.65 and a.title == "Herb spot by the river" and a.id == "gcvw:1796896000-1" and a.at == clock, lastSaid())
check("add confirms in plain words", lastSaid():find('Saved "Herb spot by the river" at 42.0, 65.0 in Elwynn Forest', 1, true), lastSaid())

world.pos = { 0.123456, 0.9 } ; clock = clock + 60
cmd("add Second\tline\nbreak")
check("control characters in a title become spaces", GCVW_DB.notes[2].title == "Second line break" and GCVW_DB.notes[2].x == 0.1235, GCVW_DB.notes[2].title)

world.map, world.pos = 2652, nil ; clock = clock + 60
cmd("add Inside the dungeon")
check("no position available: saved without a spot, and the player is told", GCVW_DB.notes[3].x == nil and GCVW_DB.notes[3].map == 2652 and lastSaid():find("without an exact spot", 1, true), lastSaid())

world.map = nil
cmd("add Loading screen")
check("unknown map: nothing saved, player told", #GCVW_DB.notes == 3 and lastSaid():find("nothing was saved", 1, true), lastSaid())

world.map, world.pos = 1429, { 0.13, 0.88 }
printed = {}
cmd("")
check("list shows this map's notes, nearest first", printed[1]:find("1. Second line break", 1, true) and printed[2]:find("2. Herb spot", 1, true) and #printed == 2, table.concat(printed, " | "))

cmd("go 2")
check("go sets the game's own map pin and turns on tracking", waypoint and waypoint.uiMapID == 1429 and waypoint.position.x == 0.42 and supertracked == true)
cmd("go 9")
check("go with a wrong number explains what to do", lastSaid():find("Use a number from the last /gcvw list", 1, true))

cmd("del 1")
check("del removes exactly the listed note", #GCVW_DB.notes == 2 and GCVW_DB.notes[1].title == "Herb spot by the river")
cmd("go 1")
check("numbers are not reused after a delete until the list is shown again", lastSaid():find("Use a number", 1, true))

GCVW_DB.notes[1].title = 'Quote " and back\\slash'
local text = ns.exportText()
local f = assert(io.open(out .. "/addon-export.json", "w")) ; f:write(text, "\n") ; f:close()
check("export is one line of interchange JSON", text:find('^{"format":"green%-core%-vw/forever%-notes@1","flavor":"forever"') and not text:find("\n"))
check("export writes null for a missing spot", text:find('"uiMapId":2652,"x":null,"y":null', 1, true))

-- ---------- SavedVariables round trip: write GCVW_DB the way the game writes a saved file, then reload ----------
local function ser(v, indent)
  local t = type(v)
  if t == "string" then return ("%q"):format(v):gsub("\\\n", "\\n") end
  if t == "number" or t == "boolean" then return tostring(v) end
  local parts, pad = { "{" }, string.rep("\t", indent)
  local seq = #v
  for i = 1, seq do table.insert(parts, pad .. "\t" .. ser(v[i], indent + 1) .. ", -- [" .. i .. "]") end
  for k, val in pairs(v) do
    if not (type(k) == "number" and k >= 1 and k <= seq and k % 1 == 0) then
      local key = type(k) == "string" and ("[%q]"):format(k) or ("[" .. tostring(k) .. "]")
      table.insert(parts, pad .. "\t" .. key .. " = " .. ser(val, indent + 1) .. ",")
    end
  end
  table.insert(parts, pad .. "}") return table.concat(parts, "\n")
end
local saved = "\nGCVW_DB = " .. ser(GCVW_DB, 0) .. "\n"
f = assert(io.open(out .. "/GreenCoreVW.saved.lua", "w")) ; f:write(saved) ; f:close()
local before = ns.exportText()
GCVW_DB = nil ; assert(loadstring(saved))()            -- the game runs the saved file before ADDON_LOADED
frames[1].scripts.OnEvent(frames[1], "ADDON_LOADED", "GreenCoreVW")
check("notes survive a save and reload unchanged", ns.exportText():gsub('"exportedAt":"[^"]*"', "") == before:gsub('"exportedAt":"[^"]*"', ""))

GCVW_DB = { "not", "our", "layout" } ; ns.initDB()
check("an unreadable saved layout is set aside, not deleted", GCVW_DB.version == 1 and GCVW_DB_unreadable and GCVW_DB_unreadable[1] == "not")

print_orig(("SUMMARY %d checks, %d failures"):format(n, failures))
os.exit(failures == 0 and 0 or 1)
