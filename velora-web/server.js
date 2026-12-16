// The startup file on Plesk, which runs Node apps through Passenger. Run `npm run build` first.
// CommonJS, because Passenger loads this file with `require`.
process.env.NODE_ENV ??= 'production';

const { createServer } = require('node:http');
const next = require('next');

const app = next({ dev: false, dir: __dirname });
const handle = app.getRequestHandler();

// A failed start is left unhandled on purpose: it ends the process and lands in Plesk's log.
app.prepare().then(() => {
  createServer((request, response) => handle(request, response)).listen(process.env.PORT ?? 3000);
});
