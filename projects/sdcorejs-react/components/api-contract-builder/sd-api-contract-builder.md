# SdApiContractBuilder

Describes an API without writing code: what the screen gives, how the request is built from it, what the
response looks like, and what the screen gets back. The result is one JSON contract that your application can
save, check and run. Import it from `@sdcorejs/react/components/api-contract-builder`.

```tsx
const variables: SdApiContractConfiguration = {
  env: {
    baseUrl: { type: 'string', label: 'API address' },
    token: { type: 'string', label: 'Access token', sensitive: true },
  },
};

<SD_API_CONTRACT_CONFIGURATION value={variables}>
  <SdApiContractBuilder model={contract} onModelChange={setContract} onValidChange={setValid} />
</SD_API_CONTRACT_CONFIGURATION>;
```

The builder never sends a request. It also never asks for the value of a variable, only for its name and type.

## Props

| Prop                  | Default  | Meaning                                                                            |
| --------------------- | -------- | ---------------------------------------------------------------------------------- |
| `model`               | –        | The contract. Without one, a button creates an empty contract.                     |
| `mode`                | `'edit'` | `'view'` shows a summary, the check and the JSON.                                  |
| `disabled`            | `false`  | Every step can still be opened and read, but nothing can be changed.               |
| `autoId`              | –        | Automation ID. The parts add their own name, such as `<autoId>-step-request`.      |
| `onModelChange`       | –        | Gets a new contract with each change. Your object is never written to.             |
| `onDiagnosticsChange` | –        | What the check found. Called once at the start and when the result changes.        |
| `onValidChange`       | –        | Called once at the start, and when the contract becomes valid or stops being valid. |

Pass the contract from `onModelChange` back as `model`.

## The six steps

General, input schema, request, response, output and review. A row opens a drawer with one field. Nothing changes until **Save**,
and closing the drawer asks first when something was edited. The review step lists what is wrong and leads to
the step where it can be repaired. Its JSON can be edited too. Text that is not valid JSON leaves the contract
as it was.

## Sources

| Expression            | Reads                                            | Allowed in         |
| --------------------- | ------------------------------------------------ | ------------------ |
| `${input.<field>}`    | A field of the input                             | request            |
| `${env.<name>}`       | A variable of the application                    | request and output |
| `${res.status}`       | The status code                                  | output             |
| `${res.headers.<n>}`  | A header of the response                         | output             |
| `${res.body.<field>}` | A field of the body. Lists are read as they are. | output             |

They are paths and not code. Text around them is allowed: `Bearer ${env.token}`.

## Functions

They need no component and also run on a server.

| Function                                                         | Result                                                    |
| ---------------------------------------------------------------- | --------------------------------------------------------- |
| `validateSdApiContract(contract, configuration?)`                | A list of `{ code, severity, path, message }`             |
| `serializeSdApiContract(contract)`                               | JSON whose keys always have the same order                |
| `parseSdApiContractTemplate(text)`                               | The parts of a text with sources                          |
| `listSdApiContractSchemaFields(schema)`                          | Every field with its path and type                        |
| `listSdApiContractResponseFields(res)`                           | Every field that an output can read                       |
| `sdApiContractSearchSample()` and two more samples               | Contracts to start from                                   |

The messages of the check are English, for logs and for tests. Use `code` for your own texts.

## Contract

Ported from
[Angular v19 at 085d4788d](https://github.com/sdcorejs/sdcorejs-angular/tree/085d4788dc6f7ca8f901e6d4eaeb0ab714d2f144/versions/v19/projects/sdcorejs-angular/components/api-contract-builder).

| Angular                                   | React                                   |
| ----------------------------------------- | --------------------------------------- |
| `sd-api-contract-builder`                 | `SdApiContractBuilder`                  |
| `[(model)]`                               | `model`, `onModelChange`                |
| `diagnosticsChange`, `validChange`        | `onDiagnosticsChange`, `onValidChange`  |
| `provideSdApiContract(configuration)`     | `<SD_API_CONTRACT_CONFIGURATION value>` |
| types and functions `…SdApiContract…`     | the same                                |

Differences:

- Type, label, description and time format of a field inside another field belong to that field. In Angular
  the drawer writes them over a copy of the outer field.
- A status code that is not a number stays in the field as it was typed, and the check reports it.
- Text that is not valid JSON counts until the author leaves the review step. In Angular the contract then
  stays invalid.
- Problems are buttons only where they lead somewhere, so not in `view` mode.
- On a narrow screen the steps keep their names for a screen reader.
