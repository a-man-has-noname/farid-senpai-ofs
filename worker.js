// Serves the static files in ./public. The tool moved from ofs.farid-senpai.com to
// tools.farid-senpai.com: old links get a permanent redirect to the same path.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === 'ofs.farid-senpai.com') {
      url.hostname = 'tools.farid-senpai.com';
      return Response.redirect(url.toString(), 301);
    }
    return env.ASSETS.fetch(request);
  },
};
