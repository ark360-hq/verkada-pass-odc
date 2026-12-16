// Block: VerkadaPassEvents, OnDestroy client action, JavaScript node.
// JavaScript node input: ListenerId (Text), set from the block's local variable ListenerId.
var store = window.__verkadaPassListeners || {};
var handles = store[$parameters.ListenerId] || [];
handles.forEach(function (h) {
  Promise.resolve(h).then(function (handle) {
    if (handle && typeof handle.remove === "function") { handle.remove(); }
  }).catch(function () {});
});
delete store[$parameters.ListenerId];
