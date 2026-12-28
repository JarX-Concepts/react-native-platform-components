#pragma once

#ifdef __ANDROID__

#include <fbjni/fbjni.h>
#include <react/jni/ReadableNativeMap.h>
#include <react/renderer/core/LayoutConstraints.h>
#include <react/renderer/core/Props.h>
#include <react/renderer/core/conversions.h>
#include <react/utils/ContextContainer.h>

#include <memory>
#include <optional>

namespace facebook::react {

/**
 * Measures a component on Android with its view manager's measure(), called
 * synchronously from Yoga through FabricUIManager.measure, the way React
 * Native's own Switch and ProgressBar measure. The view manager builds a
 * scratch view from [props] and returns its size in dp.
 *
 * A shadow node whose native view reports its size through state uses this
 * for the layouts before that state arrives: the view, preallocated before
 * the commit that first lays it out, reports its size a frame or two after
 * that layout has been drawn with a fallback size.
 *
 * Returns nullopt when it can't measure (no props to send on a React Native
 * without serializable props, the surface stopped, or the view manager
 * returned no size), and the caller keeps its fallback.
 */
inline std::optional<Size> pcMeasureNatively(
    const std::shared_ptr<const ContextContainer>& contextContainer,
    SurfaceId surfaceId,
    const char* componentName,
    const Props& props,
    const LayoutConstraints& layoutConstraints) {
#ifdef RN_SERIALIZABLE_STATE
  if (!contextContainer) {
    return std::nullopt;
  }
  auto fabricUIManager =
      contextContainer->find<jni::global_ref<jobject>>("FabricUIManager");
  if (!fabricUIManager) {
    return std::nullopt;
  }

  static auto measure =
      jni::findClassStatic("com/facebook/react/fabric/FabricUIManager")
          ->getMethod<jlong(
              jint,
              jstring,
              ReadableMap::javaobject,
              ReadableMap::javaobject,
              ReadableMap::javaobject,
              jfloat,
              jfloat,
              jfloat,
              jfloat)>("measure");

  auto name = jni::make_jstring(componentName);
  auto propsMap = ReadableNativeMap::newObjectCxxArgs(props.rawProps);
  auto propsReadable = jni::make_local(
      reinterpret_cast<ReadableMap::javaobject>(propsMap.get()));

  const auto& minimumSize = layoutConstraints.minimumSize;
  const auto& maximumSize = layoutConstraints.maximumSize;
  auto size = yogaMeassureToSize(measure(
      *fabricUIManager,
      surfaceId,
      name.get(),
      nullptr,
      propsReadable.get(),
      nullptr,
      minimumSize.width,
      maximumSize.width,
      minimumSize.height,
      maximumSize.height));
  if (size.width <= 0 || size.height <= 0) {
    return std::nullopt;
  }
  return size;
#else
  (void)contextContainer;
  (void)surfaceId;
  (void)componentName;
  (void)props;
  (void)layoutConstraints;
  return std::nullopt;
#endif
}

} // namespace facebook::react

#endif
