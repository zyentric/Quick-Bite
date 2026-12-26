import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Platform,
  Animated,
} from 'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { getFocusedRouteNameFromRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeColors, ThemeColors } from '../../theme/colors';
import { useCart } from '../../context/CartContext';
import Icons from '../../constants/icons';

interface TabConfig {
  name: string;
  label: string;
  icon: any;
  isHero?: boolean;
}

const TAB_CONFIGS: Record<string, TabConfig> = {
  Home: {
    name: 'Home',
    label: 'Home',
    icon: Icons.home,
  },
  Favorites: {
    name: 'Favorites',
    label: 'Favorite',
    icon: Icons.favorite,
  },
  FoodMenu: {
    name: 'FoodMenu',
    label: 'Explore',
    icon: Icons.spoons,
    isHero: true,
  },
  Cart: {
    name: 'Cart',
    label: 'Cart',
    icon: Icons.cart,
  },
  Orders: {
    name: 'Orders',
    label: 'Orders',
    icon: Icons.order,
  },
};

export function CustomBottomTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const { totalItems } = useCart();
  const styles = getStyles(colors, insets.bottom);

  const [barWidth, setBarWidth] = useState(0);
  const indicatorAnim = useRef(new Animated.Value(state.index)).current;

  useEffect(() => {
    Animated.spring(indicatorAnim, {
      toValue: state.index,
      useNativeDriver: true,
      friction: 8,
      tension: 75,
    }).start();
  }, [state.index, indicatorAnim]);

  // Check if current focused route specifies hidden tab bar
  const focusedRoute = state.routes[state.index];
  const focusedOptions = descriptors[focusedRoute?.key]?.options;
  if (focusedOptions?.tabBarStyle && (focusedOptions.tabBarStyle as any).display === 'none') {
    return null;
  }

  // Hide bottom tab bar if currently viewing FoodDetails or other full-screen modals
  const nestedRouteName = getFocusedRouteNameFromRoute(focusedRoute);
  if (nestedRouteName === 'FoodDetails' || nestedRouteName === 'Filter') {
    return null;
  }

  const innerBarWidth = barWidth > 18 ? barWidth - 18 : 0;
  const slotWidth = innerBarWidth > 0 && state.routes.length > 0 ? innerBarWidth / state.routes.length : 0;
  const pillWidth = slotWidth > 8 ? slotWidth - 8 : slotWidth;

  return (
    <View style={styles.tabBarWrapper} pointerEvents="box-none">
      <View
        style={styles.tabBarContainer}
        onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
      >
        {/* Smooth Sliding Active Pill Background */}
        {slotWidth > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.slidingActivePill,
              {
                width: pillWidth,
                opacity: state.routes[state.index]?.name === 'FoodMenu' ? 0 : 1,
                transform: [
                  {
                    translateX: indicatorAnim.interpolate({
                      inputRange: state.routes.map((_, i) => i),
                      outputRange: state.routes.map((_, i) => 8 + slotWidth * i + (slotWidth - pillWidth) / 2),
                    }),
                  },
                ],
              },
            ]}
          />
        )}

        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;
          const config = TAB_CONFIGS[route.name] || {
            name: route.name,
            label: route.name,
            icon: Icons.home,
          };

          const isHero = config.isHero;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate({ name: route.name, merge: true } as any);
            }
          };

          const onLongPress = () => {
            navigation.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          if (isHero) {
            /* Center Elevated Circular Hero Button (e.g. Explore / Menu) */
            return (
              <TouchableOpacity
                key={route.key}
                accessibilityRole="button"
                accessibilityState={isFocused ? { selected: true } : {}}
                accessibilityLabel={options.tabBarAccessibilityLabel}
                testID={options.tabBarButtonTestID}
                onPress={onPress}
                onLongPress={onLongPress}
                style={styles.heroTabButton}
                activeOpacity={0.82}
                hitSlop={{ top: 14, bottom: 10, left: 10, right: 10 }}
              >
                <View style={[styles.heroCircleButton, isFocused && styles.heroCircleButtonActive]}>
                  <Image
                    source={config.icon}
                    style={[styles.heroIcon, isFocused && styles.heroIconActive]}
                  />
                </View>
                <Text
                  style={[
                    styles.heroLabel,
                    isFocused ? styles.heroLabelActive : styles.heroLabelInactive,
                  ]}
                  numberOfLines={1}
                >
                  {config.label}
                </Text>
              </TouchableOpacity>
            );
          }

          /* Standard Tab Buttons (Home, Saved, Cart, Orders) */
          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel}
              testID={options.tabBarButtonTestID}
              onPress={onPress}
              onLongPress={onLongPress}
              style={styles.tabButton}
              activeOpacity={0.75}
              hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
            >
              <View style={styles.iconContainer}>
                <Image
                  source={config.icon}
                  style={[
                    styles.tabIcon,
                    isFocused ? styles.tabIconActive : styles.tabIconInactive,
                  ]}
                />
                {/* Active Cart Item Badge */}
                {route.name === 'Cart' && totalItems > 0 && (
                  <View style={styles.badgePill}>
                    <Text style={styles.badgeText}>{totalItems > 9 ? '9+' : totalItems}</Text>
                  </View>
                )}
              </View>

              <Text
                style={[
                  styles.tabLabel,
                  isFocused ? styles.tabLabelActive : styles.tabLabelInactive,
                ]}
                numberOfLines={1}
              >
                {config.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const getStyles = (colors: ThemeColors, bottomInset: number) =>
  StyleSheet.create({
    tabBarWrapper: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      backgroundColor: 'transparent',
      paddingHorizontal: 16,
      paddingBottom: Math.max(bottomInset, Platform.OS === 'ios' ? 16 : 12),
    },
    tabBarContainer: {
      flexDirection: 'row',
      height: 64,
      backgroundColor: colors.surface,
      borderRadius: 28,
      paddingHorizontal: 8,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.14,
      shadowRadius: 16,
      elevation: 12,
      alignItems: 'center',
      justifyContent: 'space-around',
    },
    slidingActivePill: {
      position: 'absolute',
      top: 7,
      bottom: 7,
      left: 0,
      borderRadius: 20,
      backgroundColor: 'rgba(232, 93, 34, 0.12)',
      borderWidth: 1,
      borderColor: 'rgba(232, 93, 34, 0.25)',
    },
    tabButton: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      height: '100%',
      zIndex: 2,
    },
    heroTabButton: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: -20,
      zIndex: 3,
    },
    heroCircleButton: {
      width: 50,
      height: 50,
      borderRadius: 25,
      backgroundColor: colors.primary,
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 3,
      borderColor: colors.surface,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.4,
      shadowRadius: 10,
      elevation: 10,
      marginBottom: 2,
    },
    heroCircleButtonActive: {
      transform: [{ scale: 1.06 }],
      backgroundColor: '#FF6B35',
      shadowOpacity: 0.8,
      shadowRadius: 14,
    },
    heroIcon: {
      width: 24,
      height: 24,
      tintColor: '#FFFFFF',
      resizeMode: 'contain',
    },
    heroIconActive: {
      tintColor: '#FFFFFF',
    },
    heroLabel: {
      fontSize: 11,
      textAlign: 'center',
      letterSpacing: 0.2,
    },
    heroLabelActive: {
      color: colors.primary,
      fontWeight: '800',
    },
    heroLabelInactive: {
      color: colors.textMuted,
      fontWeight: '600',
    },
    iconContainer: {
      width: 28,
      height: 28,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 3,
    },
    tabIcon: {
      width: 22,
      height: 22,
      resizeMode: 'contain',
    },
    tabIconActive: {
      tintColor: colors.primary,
      opacity: 1,
      transform: [{ scale: 1.06 }],
    },
    tabIconInactive: {
      tintColor: colors.textMuted,
      opacity: 0.75,
    },
    tabLabel: {
      fontSize: 11,
      textAlign: 'center',
      letterSpacing: 0.2,
    },
    tabLabelActive: {
      color: colors.primary,
      fontWeight: '800',
    },
    tabLabelInactive: {
      color: colors.textMuted,
      fontWeight: '600',
    },
    activeGlowDash: {
      width: 20,
      height: 3.5,
      borderRadius: 2,
      backgroundColor: '#F7C653', // Glowing Brand Gold neon dash (matches screenshot layout)
      marginTop: 4,
      shadowColor: '#F7C653',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.9,
      shadowRadius: 6,
      elevation: 6,
    },
    inactiveDashPlaceholder: {
      width: 20,
      height: 3.5,
      marginTop: 4,
      backgroundColor: 'transparent',
    },
    badgePill: {
      position: 'absolute',
      top: -4,
      right: -6,
      backgroundColor: colors.primary,
      borderRadius: 9,
      minWidth: 16,
      height: 16,
      paddingHorizontal: 4,
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 1.5,
      borderColor: colors.surface,
    },
    badgeText: {
      color: '#FFFFFF',
      fontSize: 9,
      fontWeight: '900',
      lineHeight: 10,
    },
  });

export default CustomBottomTabBar;



