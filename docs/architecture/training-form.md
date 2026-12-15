# Scheduling with useSdForm

Open `/#booking` in the showcase. This [local example](../../showcase/src/booking.tsx) uses the public package and renders a proposal for a training session. It never sends the form or stores a booking.

## Try the workflow

1. Press **Kiểm tra lịch** with the three required fields empty. The form reveals the errors and leaves the preview empty.
2. Enter a class name, add **Chăm sóc** under **Chủ đề** with Enter, type **Mai** in the instructor field, select **Lê Mai**, then select **Đà Nẵng**. Both choices have the numeric key zero. They remain present in the submitted object.
3. Enter an invalid day or a start time between quarter hours. Correct both fields and submit again. The single-session payload contains `day` and `start`.
4. Choose **Trực tuyến** and **Nhiều buổi**. The site stays visible and disabled. Open **Nhóm tham dự**, select **Miền Nam** and apply. The teams array now contains 2 and 3. The range editors replace the single-session controls. Set a start time after the end time to see range validation. Correct it, open **Ngày nghỉ** and choose 19 August. The calendar only enables days within the range. A change to the date range clears previous exceptions.
5. Enable **Nhắc lịch** and **Đính kèm tài liệu**. A reminder entered as 07:30 on 18 August 2027 in the Vietnam time zone becomes `2027-08-18T00:30:00.000Z`. Submit to inspect the payload. The site and single-session fields are absent.
6. Try a malformed reminder and press **Đặt lại**. The new form has the original schedule, no pending text and no visible errors.

## Registration and reset

Each field gets a unique name and the same `form` object. The parent owns controlled values. The registry reads the latest committed field states when the user submits.

```tsx
const form = useSdForm();

function checkSchedule() {
  form.markAllAsTouched();
  if (form.valid) return form.value;
}
```

The app keeps previously entered values when switching modes. Unmounted fields unregister and disabled fields stay out of `form.value`. Each range has one entry for its two endpoints. A nested provider pins Asia/Ho_Chi_Minh while inheriting language and theme. The date and time fields keep their local formats. The reminder requests ISOString serialization explicitly.

Use `form.reset()` to reset the interaction state of a mounted registry. Reset controlled models separately. The demo starts an entirely new draft by changing the form key. This clears partial edits even when the last committed value already equals the initial value. See the [browser test](../../e2e/showcase.spec.ts) for the two expected objects and the [StrictMode test](../../projects/sdcorejs-react/forms/models/src/registration.spec.tsx) for registry reset.
