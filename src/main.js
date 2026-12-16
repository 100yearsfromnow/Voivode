// Small bootstrap. The engine and title load on demand; other scenes load as needed.
import {installStartupRecovery,startupLoading,startupFailed} from './ui/startupStatus.js';
installStartupRecovery();startupLoading('Loading Voivode…');
import('./boot.js').catch(error=>startupFailed('Voivode could not start. Please reload the game.',error));
