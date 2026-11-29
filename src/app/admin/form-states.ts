// What the admin panel's two plain forms get back from their actions. Kept apart from `actions.ts`: a file
// of server actions may export nothing but actions.

export type LoginState = {
  /** Signed in: the cookie is set, and the form loads the page again. */
  ok?: boolean;
  error?: string;
  /** Handed back, so that the field keeps what was typed after a failed attempt. */
  username?: string;
};

export type PasswordState = {
  error?: string;
  /** Changed: the form says so and loads the page again, so that the panel stops asking for a new password. */
  ok?: boolean;
};
