// Old Squarespace addresses (mastersgym.se before the new site): news and blog posts
// go to the news page instead of a dead end. Main pages have their own redirect folders.
// Loaded from the 404 page by two paths (domain root and the /masters-gym/ preview); runs once.
(function () {
  if (window.__oldUrls) return; window.__oldUrls = true;
  var p = location.pathname.replace(/\/+$/, '');
  var m = p.match(/^(.*?)\/(nyheter|nyhetertt|blog-1)\/.+/);
  if (m) location.replace(m[1] + '/nyheter.html');
})();
