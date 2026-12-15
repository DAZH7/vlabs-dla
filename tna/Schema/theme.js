function SwitchTheme() {
	let theme = document.getElementById('theme');

	if (theme.getAttribute('href') == 'pstyles-light.css') {
		theme.setAttribute('href', 'pstyles.css');
	} else {
		theme.setAttribute('href', 'pstyles-light.css');
	}
}