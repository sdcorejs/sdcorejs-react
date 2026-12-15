# Form architecture

The caller owns model. Parent updates are silent. A user edit emits model change before the SD callback. An explicit clear sets null and emits cleared last. Track touched and dirty independently, link label, hint and visible error to a stable ID and cancel obsolete async work. Viewed mode is static, inline remains editable. Reconcile exact clear and blur rules per control.
