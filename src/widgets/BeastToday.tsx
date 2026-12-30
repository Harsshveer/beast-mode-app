import { createWidget } from 'expo-widgets';

// Not '@/lib/...': the tool that puts the layouts into the build only follows relative paths.
import { NO_DATA } from '../lib/widget-data';
import { BeastWidget } from './layout';

export default createWidget('BeastToday', BeastWidget, NO_DATA);
