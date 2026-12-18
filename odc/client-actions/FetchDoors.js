// Client action: FetchDoors
// JavaScript node. Common outputs: Success (Boolean), ErrorCode (Text), ErrorMessage (Text).
// Inputs: none. Outputs: DoorsJson (Text), Stale (Boolean).
// The client action returns DoorsJson as it is. The app deserialises it into a List of its own structure Door
// {Id Text, Name Text, Type Text, SectionName Text, BuildingId Text, FloorId Text, ImageUrl Text}.
// ErrorCode PartialFetch comes with Success True: the doors are the last known list and Stale is True.
// Call this before StartBle and RemoteUnlock each time the app runs.
// MABS exposes Capacitor plugins on window.CapacitorPlugins. window.Capacitor.Plugins is the plain Capacitor fallback.
var plugin = (window.CapacitorPlugins && window.CapacitorPlugins.VerkadaPass) ||
  (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.VerkadaPass);
$parameters.Success = false;
$parameters.ErrorCode = "";
$parameters.ErrorMessage = "";
$parameters.DoorsJson = "[]";
$parameters.Stale = false;
function finish(r) {
  r = r || {};
  $parameters.Success = r.Success === true;
  $parameters.ErrorCode = r.ErrorCode || ($parameters.Success ? "" : "Unknown");
  $parameters.ErrorMessage = r.ErrorMessage || "";
  $parameters.DoorsJson = JSON.stringify(r.Doors || []);
  $parameters.Stale = r.Stale === true;
  $resolve();
}
function fail(e) {
  finish({ Success: false, ErrorCode: "Unknown", ErrorMessage: (e && e.message) || "The Verkada Pass plugin call failed." });
}
if (!plugin) {
  finish({ Success: false, ErrorCode: "PluginUnavailable", ErrorMessage: "The Verkada Pass plugin is not in this build. Generate a new mobile package that includes it." });
} else {
  try {
    plugin.FetchDoors().then(finish).catch(fail);
  } catch (e) {
    fail(e);
  }
}
