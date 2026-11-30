# Auth email templates

Paste each file into Supabase → Authentication → Emails → Templates (needs custom SMTP saved first).

| Template | File | Subject |
|---|---|---|
| Confirm sign up | confirm-signup.html | Your Paperwise code: {{ .Token }} |
| Reset password | reset-password.html | Reset your Paperwise password: {{ .Token }} |
| Reauthentication | reauthentication.html | Confirm it's you: {{ .Token }} |
| Magic link or OTP | magic-link.html | Your Paperwise login code: {{ .Token }} |
| Change email address | change-email.html | Confirm your new email: {{ .Token }} |
