const cleanUrl = new URL(location.href);
cleanUrl.search = '';
cleanUrl.hash = '';

if (cleanUrl.toString() !== location.href) {
  history.replaceState(null, '', cleanUrl.toString());
}
