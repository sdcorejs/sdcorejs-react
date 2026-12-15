# Angular react mapping

Map a signal input to its public alias and a model to a controlled prop with its own callback. Translate content slots to children or typed render functions, public methods to refs, DI to context and pure pipes to functions. Angular lifecycle methods and NgModules remain framework specific.

| Angular | React | Review |
| --- | --- | --- |
| provideSdCore(configuration) | SdCoreProvider with configuration | Provider and portal scope, default language and zone |
| [(model)] | model and onModelChange | Commit in the parent, preserve null and zero, avoid duplicate updates |
| (sdChange) | onSdChange | Compare payload and order relative to model changes |
| FormGroup | useSdForm with form and name | Read on submit. Reset interaction and parent values separately |
| @ViewChild | Typed ref with useImperativeHandle | Check methods after mount, disabled handling and cleanup |
| TemplateRef | ReactNode or render callback | Preserve context typing and accessible names |
| Observable subscriptions | Local subscription or effect cleanup | Dispose handles and abort stale work |
| Router link | Host link or navigation adapter | Check routes, query parameters, guard behavior and permissions |

The [package example](../../README.npm.md) and [customer workflow](../../showcase/src/records.tsx) cover controlled updates. See the [feature contracts](../component-index.md) before assuming a one-to-one conversion.
