// IconNativeComponent.ts
//
// A decorative icon drawn by the platform, sized like text: GlassDisclosure's
// pill indicator. Internal; not exported.
import type { ColorValue, HostComponent, ViewProps } from 'react-native';
import { codegenNativeComponent } from 'react-native';
import type { Double, WithDefault } from './codegenTypes';

/**
 * Icon fields, pre-resolved on the JS side (see icons.ts).
 */
export type IconFields = Readonly<{
  iconType: string; // '' | 'sfSymbol' | 'drawable' | 'image'
  iconName: string; // SF Symbol (iOS) or drawable resource name (Android)
  iconRequest: string;
  iconUri: string; // Resolved image URI when iconType === 'image'
  iconScale: Double; // Resolved image scale when iconType === 'image'
  iconTinted: string; // 'true' | 'false': draw the image as a tinted template
}>;

export interface IconNativeProps extends ViewProps {
  /** The icon; ignored when `disclosure` is set. */
  icon?: IconFields;

  /**
   * Draws the platform's disclosure indicator instead of `icon`: UIKit's
   * navigation title menu chevron (`chevron.down.circle.fill` in its
   * secondary colors) on iOS, Material's expand-more chevron on Android.
   */
  disclosure?: WithDefault<boolean, false>;

  /** Tint of the icon (template images, symbols, drawables). */
  color?: ColorValue;

  /**
   * The unscaled size the view's frame was laid out for, in points (dp). The
   * view scales it like text, so on Android 14+, whose large text sizes scale
   * non-linearly, the icon matches the text next to it.
   */
  size?: WithDefault<Double, 20>;

  /** Largest text scale of the icon, as on `Text`; below 1 = no cap. */
  maxFontSizeMultiplier?: WithDefault<Double, 0>;
}

export default codegenNativeComponent<IconNativeProps>(
  'PCIcon'
) as HostComponent<IconNativeProps>;
