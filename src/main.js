// Small bootstrap. The engine and title load on demand; other scenes load as needed.
import('./boot.js').catch(error => console.error('VOIVODE could not start',error));
