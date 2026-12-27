// LongLabelsDemo.tsx
// The components with fixed or shared widths, labeled in languages whose
// words run long (German, Finnish), whose lines run tall (Vietnamese, Thai),
// or that are written right to left (Arabic). The e2e flow checks that
// nothing spills out of its container or is cut off where the platform would
// wrap or truncate it.
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  ActionSheet,
  ButtonGroup,
  ChipGroup,
  Dialog,
  FloatingActionButton,
  NavigationRail,
  SegmentedControl,
  SelectionMenu,
  TabBar,
  TextField,
  type PlatformIcon,
} from 'react-native-platform-components';
import {
  ChipTabs,
  Divider,
  PillButton,
  Section,
  useDemoColors,
} from './DemoUI';

type Language = 'de' | 'fi' | 'vi' | 'th' | 'ar';

export const LONG_LABEL_LANGUAGES: readonly {
  label: string;
  value: Language;
}[] = [
  { label: 'Deutsch', value: 'de' },
  { label: 'Suomi', value: 'fi' },
  { label: 'Tiếng Việt', value: 'vi' },
  { label: 'ไทย', value: 'th' },
  { label: 'العربية', value: 'ar' },
];

type Strings = {
  segments: [string, string, string];
  /** Home, Search, Notifications, Settings */
  tabs: [string, string, string, string];
  /** Save settings, Cancel, Restore defaults */
  buttons: [string, string, string];
  /** Undo, Redo, Share, Duplicate, Archive, Delete */
  toolbar: [string, string, string, string, string, string];
  /** All categories, Groceries, Household, Consumer electronics, Clothing */
  chips: [string, string, string, string, string];
  menuLabel: string;
  /** Privacy settings, Notification settings, Access permissions */
  menu: [string, string, string];
  fieldLabel: string;
  fieldSupporting: string;
  fab: string;
  dialogTitle: string;
  dialogMessage: string;
  /** Cancel, Discard, Save settings */
  dialogActions: [string, string, string];
  /** Choose from photo library, Browse documents, Take photo, Cancel */
  sheet: [string, string, string, string];
  /** The demo's own buttons */
  openDialog: string;
  openSheet: string;
};

const STRINGS: Record<Language, Strings> = {
  de: {
    segments: ['Übersicht', 'Benachrichtigungen', 'Einstellungen'],
    tabs: ['Startseite', 'Suche', 'Benachrichtigungen', 'Einstellungen'],
    buttons: ['Einstellungen speichern', 'Abbrechen', 'Zurücksetzen'],
    toolbar: [
      'Rückgängig',
      'Wiederholen',
      'Teilen',
      'Duplizieren',
      'Archivieren',
      'Löschen',
    ],
    chips: [
      'Alle Kategorien',
      'Lebensmittel',
      'Haushaltswaren',
      'Unterhaltungselektronik',
      'Bekleidung',
    ],
    menuLabel: 'Kategorie',
    menu: [
      'Datenschutzeinstellungen',
      'Benachrichtigungseinstellungen',
      'Zugriffsberechtigungen',
    ],
    fieldLabel: 'Umsatzsteuer-Identifikationsnummer',
    fieldSupporting:
      'Geben Sie die Nummer so ein, wie sie auf Ihrer Rechnung steht. Sie besteht aus dem Ländercode und bis zu zwölf Ziffern.',
    fab: 'Neue Nachricht verfassen',
    dialogTitle: 'Änderungen verwerfen?',
    dialogMessage:
      'Ihre ungespeicherten Änderungen an den Datenschutzeinstellungen gehen verloren.',
    dialogActions: ['Abbrechen', 'Verwerfen', 'Einstellungen speichern'],
    sheet: [
      'Aus der Fotomediathek auswählen',
      'Dokumente durchsuchen',
      'Foto aufnehmen',
      'Abbrechen',
    ],
    openDialog: 'Dialog öffnen',
    openSheet: 'Aktionsblatt öffnen',
  },
  fi: {
    segments: ['Yleiskatsaus', 'Ilmoitukset', 'Asetukset'],
    tabs: ['Etusivu', 'Haku', 'Ilmoitukset', 'Asetukset'],
    buttons: ['Tallenna asetukset', 'Peruuta', 'Palauta oletukset'],
    toolbar: ['Kumoa', 'Tee uudelleen', 'Jaa', 'Monista', 'Arkistoi', 'Poista'],
    chips: [
      'Kaikki luokat',
      'Elintarvikkeet',
      'Kodintarvikkeet',
      'Kulutuselektroniikka',
      'Vaatteet',
    ],
    menuLabel: 'Luokka',
    menu: ['Tietosuoja-asetukset', 'Ilmoitusasetukset', 'Käyttöoikeudet'],
    fieldLabel: 'Arvonlisäverotunniste',
    fieldSupporting:
      'Kirjoita tunniste sellaisena kuin se on laskussasi. Se koostuu maatunnuksesta ja enintään kahdestatoista numerosta.',
    fab: 'Kirjoita uusi viesti',
    dialogTitle: 'Hylätäänkö muutokset?',
    dialogMessage:
      'Tietosuoja-asetuksiin tekemäsi tallentamattomat muutokset menetetään.',
    dialogActions: ['Peruuta', 'Hylkää', 'Tallenna asetukset'],
    sheet: [
      'Valitse kuvakirjastosta',
      'Selaa asiakirjoja',
      'Ota valokuva',
      'Peruuta',
    ],
    openDialog: 'Avaa valintaikkuna',
    openSheet: 'Avaa toimintovalikko',
  },
  vi: {
    segments: ['Tổng quan', 'Thông báo', 'Cài đặt'],
    tabs: ['Trang chủ', 'Tìm kiếm', 'Thông báo', 'Cài đặt'],
    buttons: ['Lưu cài đặt', 'Hủy', 'Khôi phục mặc định'],
    toolbar: ['Hoàn tác', 'Làm lại', 'Chia sẻ', 'Nhân bản', 'Lưu trữ', 'Xóa'],
    chips: [
      'Tất cả danh mục',
      'Thực phẩm',
      'Đồ gia dụng',
      'Điện tử tiêu dùng',
      'Quần áo',
    ],
    menuLabel: 'Danh mục',
    menu: ['Cài đặt quyền riêng tư', 'Cài đặt thông báo', 'Quyền truy cập'],
    fieldLabel: 'Mã số thuế giá trị gia tăng',
    fieldSupporting:
      'Nhập mã số đúng như trên hóa đơn của bạn. Mã gồm mã quốc gia và tối đa mười hai chữ số.',
    fab: 'Soạn tin nhắn mới',
    dialogTitle: 'Loại bỏ các thay đổi?',
    dialogMessage:
      'Những thay đổi chưa lưu đối với cài đặt quyền riêng tư của bạn sẽ bị mất.',
    dialogActions: ['Hủy', 'Loại bỏ', 'Lưu cài đặt'],
    sheet: ['Chọn từ thư viện ảnh', 'Duyệt tài liệu', 'Chụp ảnh', 'Hủy'],
    openDialog: 'Mở hộp thoại',
    openSheet: 'Mở bảng tác vụ',
  },
  th: {
    segments: ['ภาพรวม', 'การแจ้งเตือน', 'การตั้งค่า'],
    tabs: ['หน้าแรก', 'ค้นหา', 'การแจ้งเตือน', 'การตั้งค่า'],
    buttons: ['บันทึกการตั้งค่า', 'ยกเลิก', 'คืนค่าเริ่มต้น'],
    toolbar: ['เลิกทำ', 'ทำซ้ำ', 'แชร์', 'ทำสำเนา', 'เก็บถาวร', 'ลบ'],
    chips: ['ทุกหมวดหมู่', 'อาหาร', 'ของใช้ในบ้าน', 'เครื่องใช้ไฟฟ้า', 'เสื้อผ้า'],
    menuLabel: 'หมวดหมู่',
    menu: ['การตั้งค่าความเป็นส่วนตัว', 'การตั้งค่าการแจ้งเตือน', 'สิทธิ์การเข้าถึง'],
    fieldLabel: 'เลขประจำตัวผู้เสียภาษีมูลค่าเพิ่ม',
    fieldSupporting:
      'กรอกหมายเลขตามที่ปรากฏในใบแจ้งหนี้ของคุณ ประกอบด้วยรหัสประเทศและตัวเลขไม่เกินสิบสองหลัก',
    fab: 'เขียนข้อความใหม่',
    dialogTitle: 'ละทิ้งการเปลี่ยนแปลงใช่ไหม',
    dialogMessage: 'การเปลี่ยนแปลงการตั้งค่าความเป็นส่วนตัวที่ยังไม่ได้บันทึกจะหายไป',
    dialogActions: ['ยกเลิก', 'ละทิ้ง', 'บันทึกการตั้งค่า'],
    sheet: ['เลือกจากคลังรูปภาพ', 'เรียกดูเอกสาร', 'ถ่ายรูป', 'ยกเลิก'],
    openDialog: 'เปิดกล่องโต้ตอบ',
    openSheet: 'เปิดแผ่นการทำงาน',
  },
  ar: {
    segments: ['نظرة عامة', 'الإشعارات', 'الإعدادات'],
    tabs: ['الرئيسية', 'بحث', 'الإشعارات', 'الإعدادات'],
    buttons: ['حفظ الإعدادات', 'إلغاء', 'استعادة الإعدادات الافتراضية'],
    toolbar: ['تراجع', 'إعادة', 'مشاركة', 'تكرار', 'أرشفة', 'حذف'],
    chips: [
      'جميع الفئات',
      'المواد الغذائية',
      'الأدوات المنزلية',
      'الإلكترونيات الاستهلاكية',
      'الملابس',
    ],
    menuLabel: 'الفئة',
    menu: ['إعدادات الخصوصية', 'إعدادات الإشعارات', 'أذونات الوصول'],
    fieldLabel: 'رقم التسجيل في ضريبة القيمة المضافة',
    fieldSupporting:
      'أدخل الرقم كما يظهر في فاتورتك. يتكون من رمز البلد وما يصل إلى اثني عشر رقمًا.',
    fab: 'كتابة رسالة جديدة',
    dialogTitle: 'هل تريد تجاهل التغييرات؟',
    dialogMessage: 'ستفقد التغييرات التي لم تحفظها على إعدادات الخصوصية.',
    dialogActions: ['إلغاء', 'تجاهل', 'حفظ الإعدادات'],
    sheet: [
      'الاختيار من مكتبة الصور',
      'تصفح المستندات',
      'التقاط صورة',
      'إلغاء',
    ],
    openDialog: 'فتح مربع الحوار',
    openSheet: 'فتح ورقة الإجراءات',
  },
};

const TAB_ICONS: { icon: PlatformIcon; selectedIcon?: PlatformIcon }[] = [
  {
    icon: { ios: 'house', android: 'home' },
    selectedIcon: { ios: 'house.fill' },
  },
  { icon: { ios: 'magnifyingglass', android: 'search' } },
  {
    icon: { ios: 'bell', android: 'notifications' },
    selectedIcon: { ios: 'bell.fill' },
  },
  { icon: { ios: 'gearshape', android: 'settings' } },
];

const SHEET_ICONS: PlatformIcon[] = [
  { ios: 'photo.on.rectangle', android: 'photo_library' },
  { ios: 'doc', android: 'description' },
  { ios: 'camera', android: 'photo_camera' },
];

const EDIT_ICON: PlatformIcon = { ios: 'pencil', android: 'edit' };

const ids = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, i) => `${prefix}-${i}`);

// One screen's worth of components in one language. Keyed by the language,
// so each language mounts fresh, as a screen does when the app starts in it
function LongLabels({ strings }: { strings: Strings }) {
  const colors = useDemoColors();
  const [segment, setSegment] = useState('long-segment-1');
  const [tab, setTab] = useState('long-tab-2');
  const [rail, setRail] = useState('long-rail-2');
  const [chips, setChips] = useState(['long-chip-0']);
  const [menu, setMenu] = useState('long-menu-1');
  const [dialog, setDialog] = useState(false);
  const [sheet, setSheet] = useState(false);

  return (
    <>
      <Section title="Segmented control">
        <View testID="long-segments-box" collapsable={false} style={styles.box}>
          <SegmentedControl
            testID="long-segments"
            segments={strings.segments.map((label, i) => ({
              label,
              value: `long-segment-${i}`,
              testID: `long-segment-${i}`,
            }))}
            selectedValue={segment}
            onSelect={setSegment}
          />
        </View>
      </Section>

      <Section title="Tab bar">
        <View testID="long-tabs-box" collapsable={false}>
          <TabBar
            testID="long-tabs"
            items={strings.tabs.map((label, i) => ({
              label,
              value: `long-tab-${i}`,
              testID: `long-tab-${i}`,
              ...TAB_ICONS[i]!,
            }))}
            selectedValue={tab}
            onSelect={setTab}
            labelVisibility="labeled"
          />
        </View>
      </Section>

      <Section title="Navigation rail">
        <View
          testID="long-rail-box"
          collapsable={false}
          style={[styles.railScreen, { backgroundColor: colors.fill }]}
        >
          <NavigationRail
            testID="long-rail"
            items={strings.tabs.map((label, i) => ({
              label,
              value: `long-rail-${i}`,
              testID: `long-rail-${i}`,
              ...TAB_ICONS[i]!,
            }))}
            selectedValue={rail}
            onSelect={setRail}
            labelVisibility="labeled"
          />
          <View style={styles.railContent} />
        </View>
      </Section>

      <Section title="Button group">
        <View testID="long-buttons-box" collapsable={false} style={styles.box}>
          <ButtonGroup
            testID="long-buttons"
            buttons={strings.buttons.map((label, i) => ({
              label,
              value: `${i}`,
            }))}
            variant="tonal"
          />
        </View>
        <Divider />
        <View testID="long-toolbar-box" collapsable={false} style={styles.box}>
          <ButtonGroup
            testID="long-toolbar"
            buttons={strings.toolbar.map((label, i) => ({
              label,
              value: `${i}`,
            }))}
            variant="outlined"
            overflow="menu"
          />
        </View>
      </Section>

      <Section title="Chips">
        <View testID="long-chips-box" collapsable={false} style={styles.box}>
          <ChipGroup
            testID="long-chips"
            chips={strings.chips.map((label, i) => ({
              label,
              value: `long-chip-${i}`,
              testID: `long-chip-${i}`,
            }))}
            wrap={false}
            selection="single"
            selectedValues={chips}
            onSelectionChange={setChips}
          />
        </View>
      </Section>

      <Section title="Selection menu">
        <View testID="long-menu-box" collapsable={false} style={styles.box}>
          <SelectionMenu
            testID="long-menu"
            presentation="embedded"
            label={strings.menuLabel}
            options={strings.menu.map((label, i) => ({
              label,
              data: `long-menu-${i}`,
            }))}
            selected={menu}
            onSelect={setMenu}
            ios={{ borderStyle: 'roundedRect' }}
            android={{ material: 'm3' }}
          />
        </View>
      </Section>

      <Section title="Text field">
        <View testID="long-field-box" collapsable={false} style={styles.box}>
          <TextField
            testID="long-field"
            label={strings.fieldLabel}
            supportingText={strings.fieldSupporting}
            supportingTextTestID="long-field-supporting"
          />
        </View>
      </Section>

      <Section title="Floating action button">
        <View testID="long-fab-box" collapsable={false} style={styles.fabArea}>
          <FloatingActionButton
            testID="long-fab"
            style={styles.fab}
            icon={EDIT_ICON}
            label={strings.fab}
          />
        </View>
      </Section>

      <Section title="Dialog and action sheet">
        <View style={[styles.box, styles.buttons]}>
          <PillButton
            testID="long-open-dialog"
            label={strings.openDialog}
            onPress={() => setDialog(true)}
          />
          <PillButton
            testID="long-open-sheet"
            label={strings.openSheet}
            onPress={() => setSheet(true)}
          />
        </View>
        <Dialog
          testID="long-dialog"
          visible={dialog}
          title={strings.dialogTitle}
          message={strings.dialogMessage}
          actions={[
            {
              id: 'cancel',
              title: strings.dialogActions[0],
              role: 'cancel',
              testID: 'long-dialog-cancel',
            },
            {
              id: 'discard',
              title: strings.dialogActions[1],
              role: 'destructive',
              testID: 'long-dialog-discard',
            },
            {
              id: 'save',
              title: strings.dialogActions[2],
              preferred: true,
              testID: 'long-dialog-save',
            },
          ]}
          onSelect={() => setDialog(false)}
          onCancel={() => setDialog(false)}
        />
        <ActionSheet
          testID="long-sheet"
          visible={sheet}
          actions={ids('long-sheet', 3).map((testID, i) => ({
            id: testID,
            title: strings.sheet[i]!,
            image: SHEET_ICONS[i],
            testID,
          }))}
          cancelTitle={strings.sheet[3]}
          cancelTestID="long-sheet-cancel"
          onSelect={() => setSheet(false)}
          onCancel={() => setSheet(false)}
        />
      </Section>
    </>
  );
}

export function LongLabelsDemo() {
  const [language, setLanguage] = useState<Language>('de');
  return (
    <>
      <ScrollView
        testID="long-languages"
        horizontal
        showsHorizontalScrollIndicator={false}
      >
        <ChipTabs
          testID="long-language"
          value={language}
          options={LONG_LABEL_LANGUAGES}
          onChange={setLanguage}
        />
      </ScrollView>
      <LongLabels key={language} strings={STRINGS[language]} />
    </>
  );
}

const styles = StyleSheet.create({
  box: { padding: 12 },
  railScreen: { height: 400, flexDirection: 'row' },
  railContent: { flex: 1 },
  fabArea: { height: 104 },
  fab: { position: 'absolute', right: 16, bottom: 16 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
