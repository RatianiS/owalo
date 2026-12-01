// Creates the admin who may sign in at /admin — or gives an existing one a new password.
//
//   npm run admin:create                         asks for the password in the terminal (it is not shown)
//   npm run admin:create -- --generate           makes up a temporary one and writes it to admin-temporary-password.txt
//   npm run admin:create -- --user nino          another name than "saba"
//   npm run admin:create -- --reset              replaces the password of an admin who already exists
//
// The password is stored as a salted scrypt hash, in the database .env.local names (MONGODB_DB, or
// "owala_space"). It never gets into the code or into git: admin-temporary-password.txt is ignored by git,
// and it is there to be deleted after the first sign-in — the panel asks for a password of one's own.
import { randomBytes, randomInt, scrypt } from "node:crypto";
import { writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { connect, loadEnv } from "./lib/env.mjs";

const PASSWORD_FILE = fileURLToPath(new URL("../admin-temporary-password.txt", import.meta.url));
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 200;

/** scrypt's cost — the same numbers and the same format as `hashPassword` in src/lib/admin/auth.ts. */
const COST = { N: 32_768, r: 8, p: 3 };

function hashPassword(password) {
  const salt = randomBytes(16);
  return new Promise((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, 64, { ...COST, maxmem: 256 * COST.N * COST.r }, (error, key) =>
      error
        ? reject(error)
        : resolve(["scrypt", COST.N, COST.r, COST.p, salt.toString("base64url"), key.toString("base64url")].join("$")),
    );
  });
}

/** Sixteen letters and digits in four groups, none of them easy to mistake for another: about 92 bits. */
function temporaryPassword() {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const group = () => Array.from({ length: 4 }, () => alphabet[randomInt(alphabet.length)]).join("");
  return [group(), group(), group(), group()].join("-");
}

/** Asks for a line in the terminal. A hidden one is not echoed: nobody reads a password over a shoulder or in the scrollback. */
function ask(question, { hidden = false } = {}) {
  const { stdin, stdout } = process;
  if (!hidden || !stdin.isTTY) {
    const lines = createInterface({ input: stdin, output: stdout });
    return new Promise((resolve) => lines.question(question, (answer) => (lines.close(), resolve(answer))));
  }
  return new Promise((resolve, reject) => {
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let typed = "";
    const done = (finish) => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.off("data", onData);
      stdout.write("\n");
      finish();
    };
    const onData = (chunk) => {
      for (const key of chunk) {
        if (key === "\r" || key === "\n") return done(() => resolve(typed));
        if (key === "\u0003") return done(() => reject(new Error("Cancelled.")));
        if (key === "\u007f" || key === "\b") typed = typed.slice(0, -1);
        else if (key >= " ") typed += key;
      }
    };
    stdin.on("data", onData);
  });
}

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const valueOf = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);

async function main() {
  loadEnv();
  const username = (valueOf("--user") ?? "saba").trim().toLowerCase();
  if (!/^[a-z0-9._-]{2,60}$/.test(username)) throw new Error("The name may hold Latin letters, digits, dots, dashes and underscores (2–60).");

  const { client, db, name } = await connect();
  try {
    const admins = db.collection("admins");
    await admins.createIndexes([{ key: { username: 1 }, unique: true }]);
    const existing = await admins.findOne({ username }, { projection: { _id: 1 } });
    if (existing && !flag("--reset")) {
      throw new Error(`"${username}" already exists in "${name}". To give them a new password, add --reset.`);
    }

    let password;
    if (flag("--generate")) {
      password = temporaryPassword();
    } else {
      console.log(`A password for "${username}" in the database "${name}" (at least ${PASSWORD_MIN} characters; it is not shown while you type).`);
      password = await ask("Password: ", { hidden: true });
      if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) throw new Error(`The password must have ${PASSWORD_MIN} to ${PASSWORD_MAX} characters.`);
      if ((await ask("Once more: ", { hidden: true })) !== password) throw new Error("The two do not match — nothing was changed.");
    }

    const now = new Date();
    const passwordHash = await hashPassword(password);
    await admins.updateOne(
      { username },
      // A made-up password is for the first sign-in only: the panel asks for another.
      flag("--generate")
        ? { $set: { passwordHash, updatedAt: now, mustChangePassword: true }, $setOnInsert: { createdAt: now } }
        : { $set: { passwordHash, updatedAt: now }, $unset: { mustChangePassword: "" }, $setOnInsert: { createdAt: now } },
      { upsert: true },
    );

    console.log(`${existing ? "New password set for" : "Created"} "${username}" in the database "${name}".`);
    if (flag("--generate")) {
      writeFileSync(
        PASSWORD_FILE,
        [
          "Owala Space — ადმინ პანელის დროებითი პაროლი",
          "",
          `მომხმარებელი: ${username}`,
          `პაროლი:       ${password}`,
          `ბაზა:         ${name}`,
          "",
          "შედი /admin-ზე, გახსენი „პარამეტრები“ და დააყენე საკუთარი პაროლი.",
          "ამის შემდეგ ეს ფაილი წაშალე — დროებითი პაროლი აღარ იმუშავებს. ფაილი git-ში არ ხვდება.",
          "",
        ].join("\n"),
      );
      console.log(`The temporary password is in ${PASSWORD_FILE} — sign in, set your own under “პარამეტრები”, then delete the file.`);
    }
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
