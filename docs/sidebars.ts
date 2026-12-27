import type { SidebarsConfig } from '@docusaurus/plugin-content-docs';

const sidebars: SidebarsConfig = {
  docs: [
    'intro',
    'installation',
    'quick-start',
    {
      type: 'category',
      label: 'Components',
      collapsed: false,
      items: [
        'components/textfield',
        'components/searchfield',
        'components/datepicker',
        'components/contextmenu',
        'components/actionsheet',
        'components/popover',
        'components/dialog',
        'components/selectionmenu',
        'components/segmentedcontrol',
        'components/tabbar',
        'components/navigationrail',
        'components/button',
        'components/buttongroup',
        'components/chip',
        'components/switch',
        'components/checkbox',
        'components/radiogroup',
        'components/radiobutton',
        'components/floatingactionbutton',
        'components/floatingtoolbar',
        'components/formsection',
        'components/glassdisclosure',
        'components/progressindicator',
        'components/scrolledgebar',
        'components/liquidglass',
      ],
    },
    {
      type: 'category',
      label: 'Guides',
      collapsed: false,
      items: [
        'guides/android-theme',
        'guides/haptics',
        'guides/icons',
        'guides/localization',
        'guides/theming',
        'guides/testing',
        'guides/troubleshooting',
        'guides/web',
      ],
    },
  ],
};

export default sidebars;
