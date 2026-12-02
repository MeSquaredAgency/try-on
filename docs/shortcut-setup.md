# “Try On” in the iPhone Share Sheet

iPhone web apps can’t appear in the Share Sheet directly. Safari doesn’t
support the Web Share Target API: [WebKit bug 194593](https://bugs.webkit.org/show_bug.cgi?id=194593)
has been open since 2019. The workaround is a small **Shortcut** that uploads the shared image to the
app’s private inbox. You set it up once, in about 2 minutes.

You need two values, both shown with Copy buttons on the app’s **Settings** page (the button at the top right of the home screen):

- **URL**: `https://<your-app>.vercel.app/api/inbox`
- **Token**: the value of `INBOX_TOKEN`

## Build the Shortcut

1. Open the **Shortcuts** app and tap **+** to make a new shortcut. Name it **Try On**.
2. Tap **ⓘ** (or the name at the top) and turn on **Show in Share Sheet**. Under the accepted types,
   leave only **Images**.
3. Add the action **Resize Image** with *Shortcut Input* as the input.
   - Tap **Size**, switch it to **Longest Edge**, and enter **1536**.
   - If you don’t see that option, set the width to **1080** and leave the height on Auto.
4. Add **Convert Image** and convert *Resized Image* to **JPEG**.
5. Add **Get Contents of URL**, paste the **URL**, then tap **Show More**:
   - **Method:** `POST`
   - **Headers:** add key `x-inbox-token` with the **Token** as the value.
   - **Request Body:** choose **Form**, then add a field of type **File** with key `file` and value
     *Converted Image*.
6. Add **Show Notification** with the text `Sent to Try On ✓`.

Use the **Send a test image to the inbox** button on the Setup page to check that the server side
works.

## Using it

| Where you found the outfit | What to do |
| --- | --- |
| Photos, Safari (long-press an image), Pinterest’s “Save image” | Share → **Try On** |
| Instagram, TikTok, most social apps (they share a *link*, not the image) | Take a screenshot, tap its preview in the corner, then Share → **Try On** |
| Anything you can copy | Long-press → Copy, then tap **Paste** in the app |

Open the app and the image is waiting at the top of **The outfit**. Tap **Outfit** to use it, or
**Me** to save it as a photo of you. Inbox images are deleted when you import them, and
automatically after 7 days.

## Troubleshooting

- **The notification shows an error or nothing happens.**
  - Check the token header name. It must be exactly `x-inbox-token`.
  - Check that the URL ends in `/api/inbox`.
- **“The Share inbox isn’t set up”.** The Vercel project needs a Blob store linked
  (Storage → Create → Blob → connect to the project), then a redeploy.
- **“Try On” isn’t in the Share Sheet.**
  - Scroll to the end of the actions row and tap **Edit Actions** to add it.
  - Check that **Show in Share Sheet** is on and the shortcut accepts Images.
