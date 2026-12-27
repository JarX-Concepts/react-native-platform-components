module.exports = {
  dependency: {
    platforms: {
      android: {
        componentDescriptors: [
          'MeasuringPCSelectionMenuComponentDescriptor',
          'MeasuringPCDatePickerComponentDescriptor',
          'MeasuringPCSegmentedControlComponentDescriptor',
          'MeasuringPCButtonComponentDescriptor',
          'MeasuringPCButtonGroupComponentDescriptor',
          'MeasuringPCTextFieldComponentDescriptor',
          'MeasuringPCSearchFieldComponentDescriptor',
          'MeasuringPCTabBarComponentDescriptor',
          'MeasuringPCNavigationRailComponentDescriptor',
          'MeasuringPCFloatingActionButtonComponentDescriptor',
          'MeasuringPCChipComponentDescriptor',
          'MeasuringPCChipGroupComponentDescriptor',
          'MeasuringPCSwitchComponentDescriptor',
          'MeasuringPCCheckboxComponentDescriptor',
          'MeasuringPCRadioGroupComponentDescriptor',
          'MeasuringPCRadioButtonComponentDescriptor',
          'PCPopoverContentRootComponentDescriptor',
        ],
        cmakeListsPath: 'src/main/jni/CMakeLists.txt',
      },
    },
  },
};
