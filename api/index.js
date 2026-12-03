// Restore the API path passed by Vercel's rewrite before invoking the local handler.
const { server } = require('../server');
module.exports = (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const route = url.searchParams.get('route');
  if (route) {
    url.searchParams.delete('route');
    req.url = `/api/${route}${url.search}`;
  }
  server.emit('request', req, res);
};
