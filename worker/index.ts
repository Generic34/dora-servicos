export interface Env {
  ASSETS: {
    fetch: (request: Request | string) => Promise<Response>;
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const response = await env.ASSETS.fetch(request);
    if (response.status === 404 && request.method === 'GET') {
      const accept = request.headers.get('accept') || '';
      if (accept.includes('text/html')) {
        const url = new URL(request.url);
        url.pathname = '/index.html';
        return env.ASSETS.fetch(new Request(url.toString(), request));
      }
    }
    return response;
  },
};
