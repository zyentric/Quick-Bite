import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, LayoutAnimation, UIManager, Platform, Image, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../types';
import { useThemeColors, ThemeColors } from '../../theme/colors';

if (Platform.OS === 'android') {
  if (UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
  }
}

type HelpCenterScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'HelpCenter'>;

const FAQ_CATEGORIES = ['General', 'Account', 'Services'];

const FAQ_DATA = [
  { id: '1', category: 'General', question: 'How do I place an order?', answer: 'Browse restaurants or menu items, tap the "+" button to add items to your cart, then go to Cart → Checkout. Choose your delivery address and payment method, and confirm your order.' },
  { id: '2', category: 'Services', question: 'Can I cancel my order?', answer: 'Yes, you can cancel an order from the "My Orders" screen as long as it has not been accepted by the restaurant. Once accepted, cancellations may not be possible.' },
  { id: '3', category: 'General', question: 'What payment methods are accepted?', answer: 'We accept Cash on Delivery (COD) and online card payments via Razorpay. More methods will be added soon.' },
  { id: '4', category: 'Services', question: 'How do I track my order?', answer: 'After placing your order, tap "Track my order" on the Order Confirmed screen or tap "Track Driver" on the My Orders screen to see real-time delivery progress on a map.' },
  { id: '5', category: 'Account', question: 'How do I change my delivery address?', answer: 'Go to Profile → Delivery Address to add or manage your saved addresses. You can also select a different address at the time of checkout.' },
];

const CONTACT_METHODS = [
  { id: 'c1', name: 'Customer service', icon: require('../../assets/customerService.png') },
  { id: 'c2', name: 'Website', icon: require('../../assets/website.png') },
  { id: 'c3', name: 'Whatsapp', icon: require('../../assets/whatsapp.png') },
  { id: 'c4', name: 'Facebook', icon: require('../../assets/facebook.png') },
  { id: 'c5', name: 'Instagram', icon: require('../../assets/instagram.png') },
];

export default function HelpCenterScreen() {
  const navigation = useNavigation<HelpCenterScreenNavigationProp>();
  const colors = useThemeColors();
  const styles = getStyles(colors);
  
  const [activeTab, setActiveTab] = useState<'FAQ' | 'ContactUs'>('FAQ');
  const [activeFaqCategory, setActiveFaqCategory] = useState('General');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedFaqId, setExpandedFaqId] = useState<string | null>('1');
  const [expandedContactId, setExpandedContactId] = useState<string | null>(null);

  const filteredFaqs = FAQ_DATA.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q)
      );
    }
    return item.category === activeFaqCategory;
  });

  const toggleFaq = (id: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedFaqId(prev => prev === id ? null : id);
  };

  const toggleContact = (id: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedContactId(prev => prev === id ? null : id);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor="#F7D055" />
      <View style={styles.container}>
        {/* Yellow Header */}
        <View style={styles.headerSection}>
          <View style={styles.headerRow}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
              <Image source={require('../../assets/back.png')} style={styles.backIconImg} />
            </TouchableOpacity>
            <View style={styles.headerTitleContainer}>
              <Text style={styles.headerTitle}>Help Center</Text>
              <Text style={styles.headerSubtitle}>How Can We Help You?</Text>
            </View>
            <View style={styles.backBtn} />
          </View>
        </View>

        {/* White Content Section */}
        <View style={styles.contentSection}>
          
          {/* Main Tabs */}
          <View style={styles.mainTabsContainer}>
            <TouchableOpacity 
              style={[styles.mainTab, activeTab === 'FAQ' && styles.mainTabActive]}
              onPress={() => setActiveTab('FAQ')}
            >
              <Text style={[styles.mainTabText, activeTab === 'FAQ' && styles.mainTabTextActive]}>FAQ</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.mainTab, activeTab === 'ContactUs' && styles.mainTabActive]}
              onPress={() => setActiveTab('ContactUs')}
            >
              <Text style={[styles.mainTabText, activeTab === 'ContactUs' && styles.mainTabTextActive]}>Contact Us</Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            
            {activeTab === 'FAQ' ? (
              <View>
                {/* Sub Categories */}
                <View style={styles.subCategoriesContainer}>
                  {FAQ_CATEGORIES.map(cat => (
                    <TouchableOpacity 
                      key={cat}
                      style={[styles.subCategoryBtn, activeFaqCategory === cat && styles.subCategoryBtnActive]}
                      onPress={() => setActiveFaqCategory(cat)}
                    >
                      <Text style={[styles.subCategoryText, activeFaqCategory === cat && styles.subCategoryTextActive]}>
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Search Bar */}
                <View style={styles.searchBox}>
                  <TextInput 
                    style={styles.searchInput}
                    placeholder="Search FAQs..."
                    placeholderTextColor="#999"
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                  />
                  {searchQuery.length > 0 && (
                    <TouchableOpacity style={styles.filterIconBtn} onPress={() => setSearchQuery('')}>
                      <Text style={{ fontWeight: '700', color: '#666' }}>✕</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {/* FAQ List */}
                <View style={styles.accordionContainer}>
                  {filteredFaqs.map(item => {
                    const isExpanded = expandedFaqId === item.id;
                    return (
                      <View key={item.id} style={styles.accordionItem}>
                        <TouchableOpacity 
                          style={styles.accordionHeader} 
                          onPress={() => toggleFaq(item.id)}
                          activeOpacity={0.7}
                        >
                          <Text style={[styles.accordionTitle, isExpanded && styles.accordionTitleActive]}>
                            {item.question}
                          </Text>
                          <View style={{ transform: [{ rotate: isExpanded ? '90deg' : '0deg' }] }}>
                            <Image source={require('../../assets/next.png')} style={styles.accordionChevronImg} />
                          </View>
                        </TouchableOpacity>
                        
                        {isExpanded && (
                          <View style={styles.accordionContent}>
                            <Text style={styles.accordionText}>{item.answer}</Text>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>

              </View>
            ) : (
              <View style={styles.contactContainer}>
                {/* Contact Us List */}
                <View style={styles.accordionContainer}>
                  {CONTACT_METHODS.map(item => {
                    const isExpanded = expandedContactId === item.id;
                    return (
                      <View key={item.id} style={styles.accordionItem}>
                        <TouchableOpacity 
                          style={styles.accordionHeader} 
                          onPress={() => toggleContact(item.id)}
                          activeOpacity={0.7}
                        >
                          <View style={styles.contactRow}>
                            <Image source={item.icon} style={styles.contactIconImg} />
                            <Text style={styles.accordionTitle}>{item.name}</Text>
                          </View>
                          <View style={{ transform: [{ rotate: isExpanded ? '90deg' : '0deg' }] }}>
                            <Image source={require('../../assets/next.png')} style={styles.accordionChevronImg} />
                          </View>
                        </TouchableOpacity>
                        
                        {isExpanded && (
                          <View style={styles.accordionContent}>
                            <Text style={styles.accordionText}>Contact details for {item.name}...</Text>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              </View>
            )}
            
            <View style={{ height: 100 }} />
          </ScrollView>
        </View>
      </View>
    </SafeAreaView>
  );
}

const getStyles = (colors: ThemeColors) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F7D055', 
  },
  container: {
    flex: 1,
    backgroundColor: colors.primary, 
  },
  headerSection: {
    backgroundColor: '#F7D055',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 30, 
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 44,
  },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
  },
  backIconImg: {
    width: 20,
    height: 20,
    resizeMode: 'contain',
    tintColor: colors.primary,
  },
  headerTitleContainer: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#fff',
    marginTop: 2,
    opacity: 0.9,
  },
  contentSection: {
    flex: 1,
    backgroundColor: '#fff',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    marginTop: -20,
    overflow: 'hidden',
  },
  mainTabsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingTop: 25,
    paddingBottom: 15,
    gap: 15,
  },
  mainTab: {
    paddingVertical: 10,
    paddingHorizontal: 30,
    borderRadius: 20,
    backgroundColor: '#FDF7E8', // Light tinted background for inactive
  },
  mainTabActive: {
    backgroundColor: colors.primary,
  },
  mainTabText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  mainTabTextActive: {
    color: '#fff',
  },
  scrollContent: {
    paddingHorizontal: 25,
  },
  subCategoriesContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 20,
    gap: 10,
  },
  subCategoryBtn: {
    paddingVertical: 8,
    paddingHorizontal: 15,
    borderRadius: 15,
    backgroundColor: '#FDF7E8',
  },
  subCategoryBtnActive: {
    backgroundColor: colors.primary,
  },
  subCategoryText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  subCategoryTextActive: {
    color: '#fff',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff', 
    borderRadius: 20,
    paddingHorizontal: 15,
    height: 40,
    marginBottom: 25,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 3,
  },
  searchInput: {
    flex: 1,
    height: 40,
    fontSize: 14,
    color: '#333',
  },
  filterIconBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
  },
  filterIconImg: {
    width: 14,
    height: 14,
    resizeMode: 'contain',
    tintColor: '#fff',
  },
  accordionContainer: {
    marginTop: 10,
  },
  accordionItem: {
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 15,
  },
  accordionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  accordionTitleActive: {
    color: '#333',
  },
  accordionChevronImg: {
    width: 12,
    height: 12,
    resizeMode: 'contain',
    tintColor: colors.primary,
  },
  accordionContent: {
    paddingBottom: 15,
    paddingRight: 20,
  },
  accordionText: {
    fontSize: 12,
    color: '#666',
    lineHeight: 18,
  },
  contactContainer: {
    paddingTop: 10,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  contactIconImg: {
    width: 24,
    height: 24,
    resizeMode: 'contain',
    tintColor: colors.primary,
  },
});
