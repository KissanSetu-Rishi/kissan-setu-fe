import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

// Kisan screens are Hindi-first; admin and merchant default to English. Every label exists in both.
const en = {
  app: 'KissanSetu Cold Store',
  login: { title: 'Sign in', phone: 'Mobile number', password: 'Password', withPassword: 'Password', withOtp: 'OTP', sendOtp: 'Send OTP', otp: 'OTP code', verify: 'Verify & sign in', submit: 'Sign in', devOtp: 'Dev mode OTP', demo: 'Demo logins (password demo12345)' },
  nav: { accountsGroup: 'Store accounts', position: 'Store position', storeBills: 'Supplier bills', storeInvoices: 'Store invoices', taxes: 'GST & TDS', storeLoans: 'Loans taken', assets: 'Fixed assets', salaries: 'Salaries', owner: "Owner's money", booksGroup: 'Books', vouchers: 'Vouchers', neft: 'NEFT / RTGS', books: 'Final books', autoVouchers: 'Auto vouchers', verify: 'Verify vouchers', bankReco: 'Bank reconciliation', period: 'Lock & year closing', chart: 'Chart of accounts', daily: 'Daily', stock: 'Stock', moneyGroup: 'Money', setup: 'Setup', indents: 'Kachhi Amad', bookings: 'Advance booking', unloading: 'Unloading slips', chittis: 'Chitti Bilti', receipts: 'Receipt vs chitti', map: 'Chamber map', takpatti: 'Takpatti', katai: 'Katai', shifting: 'Shifting / reloading', transfers: 'Stock transfer', samples: 'Sample slips', bardana: 'Bardana', takada: 'Takada', myBardana: 'Bardana', mySales: 'My sales', home: 'Home', requests: 'Requests', inward: 'Inward (Amad)', lots: 'Lots & stock', parties: 'Parties', sales: 'Sauda', gatePasses: 'Gate passes', loans: 'Peshgi (loans)', payments: 'Payments', ledger: 'Ledger', rent: 'Rent', reports: 'Reports', masters: 'Masters', settings: 'Settings', money: 'Money', offers: 'Offers', catalogue: 'Catalogue', purchases: 'Purchases', dues: 'Dues', notifications: 'Alerts', statement: 'Statement', logout: 'Sign out', more: 'More', platform: 'Platform', overview: 'Consolidated overview', stores: 'Cold storages', superAdmins: 'Super admins', account: 'My account' },
  store: { choose: 'Choose cold storage', count: '{{n}} cold storages' },
  account: { title: 'My account', password: 'Change password', current: 'Current password', new: 'New password (8+ characters)', again: 'New password again', mismatch: 'The two passwords differ', change: 'Change password', changed: 'Password changed', saved: 'Saved' },
  common: { save: 'Save', cancel: 'Cancel', close: 'Close', search: 'Search', all: 'All', bags: 'bags', bagsCap: 'Bags', date: 'Date', amount: 'Amount', rate: 'Rate', status: 'Status', lot: 'Lot', variety: 'Variety', room: 'Room', location: 'Location', party: 'Party', farmer: 'Farmer', merchant: 'Merchant', village: 'Village', phone: 'Phone', note: 'Note', print: 'Print', loading: 'Loading…', empty: 'Nothing here yet', submit: 'Submit', approve: 'Approve & post', reject: 'Reject', balance: 'Balance', weight: 'Weight', perBag: 'per bag', view: 'View', next: 'Next', prev: 'Previous', of: 'of', yes: 'Yes', no: 'No', total: 'Total', confirm: 'Confirm', edit: 'Edit', add: 'Add', retry: 'Retry', due: 'Due', paid: 'Paid', marka: 'Marka', type: 'Type', from: 'From', to: 'To', mode: 'Mode', reference: 'Reference', narration: 'Narration' },
  status: { STORED: 'In store', SOLD: 'Sold', OUT: 'Out', PENDING: 'Pending', POSTED: 'Approved', REJECTED: 'Rejected', CANCELLED: 'Cancelled', CONFIRMED: 'Confirmed', DISPATCHED: 'Dispatched', PAID: 'Paid', OPEN: 'Open', CLOSED: 'Closed', CONVERTED: 'Arrived', ARRIVED: 'Arrived', ISSUED: 'Issued', DONE: 'Done', ACTIVE: 'Active', INACTIVE: 'Inactive', DEAD: 'Dead', PART_PAID: 'Part paid', OVERDUE: 'Overdue', IN_USE: 'In use' },
  reqType: { DEPOSIT: 'Deposit (Amad)', WITHDRAW: 'Withdraw bags', LOAN: 'Peshgi (loan)', BUY: 'Buy offer', DISPATCH: 'Dispatch / lift', TRANSPORT: 'Transport', OTHER: 'Other' },
  kisan: {
    hello: 'Namaste, {{name}}', bagsIn: 'You have {{bags}} bags in {{room}}', noBags: 'No bags in store right now',
    hisaab: 'Your hisaab', payable: 'Store will pay you', receivable: 'You owe the store', settled: 'All settled',
    rentAccruing: 'Rent (not yet billed)', loanInterest: 'Peshgi interest so far', ledger: 'Account balance',
    myLots: 'My lots', newRequest: 'New request', offersWaiting: '{{count}} offer(s) on your lots', timeline: 'Recent activity',
    deposit: 'Bring potatoes', withdraw: 'Take bags out', loan: 'Ask for peshgi', transport: 'Book transport',
    accept: 'Accept offer', accepted: 'You accepted', offerFrom: 'Offer from {{name}}',
    deposited: '{{bags}} deposited', sold: '{{bags}} sold',
  },
  lot: { deposited: 'Deposited', owner: 'Owner', grading: 'Grading', catalogue: 'Catalogue', listed: 'Listed', rent: 'Rent', rentBilled: 'Billed', rentNotBilled: 'Not billed yet', splitFrom: 'Split from', parentLot: 'parent lot', movements: 'Stock movements', parties: 'Parties', liftedBy: 'Lifted by', vehicle: 'Vehicle', buyer: 'Buyer', noLoan: 'No peshgi on this lot', loanGiven: '{{amount}} given', rentBill: 'Rent bill' },
  hisaab: { rentToBill: 'Rent to bill', interest: 'Peshgi interest', openPrincipal: 'Open peshgi principal {{amount}} (already in the balance)' },
  merchant: { openSaudas: 'Open saudas', payable: 'Payable', overdue: 'Overdue', nextDue: 'Next due', readyToLift: 'Ready to lift', catalogue: 'Lots on offer', makeOffer: 'Make offer', liftRequest: 'Request dispatch', onHold: 'On hold (loan)', ageing: 'Dues ageing' },
}

type Dict = typeof en

const hi: Dict = {
  app: 'किसानसेतु कोल्ड स्टोर',
  login: { title: 'लॉग इन करें', phone: 'मोबाइल नंबर', password: 'पासवर्ड', withPassword: 'पासवर्ड', withOtp: 'ओटीपी', sendOtp: 'ओटीपी भेजें', otp: 'ओटीपी कोड', verify: 'जाँचें और लॉग इन करें', submit: 'लॉग इन', devOtp: 'डेव मोड ओटीपी', demo: 'डेमो लॉगिन (पासवर्ड demo12345)' },
  nav: { accountsGroup: 'स्टोर का हिसाब', position: 'स्टोर की स्थिति', storeBills: 'सप्लायर के बिल', storeInvoices: 'स्टोर के इनवॉइस', taxes: 'GST और TDS', storeLoans: 'लिए हुए लोन', assets: 'स्थायी संपत्ति', salaries: 'वेतन', owner: 'मालिक का पैसा', booksGroup: 'बही खाता', vouchers: 'वाउचर', neft: 'NEFT / RTGS', books: 'फाइनल बुक्स', autoVouchers: 'ऑटो वाउचर', verify: 'वाउचर जाँच', bankReco: 'बैंक मिलान', period: 'लॉक और साल बंदी', chart: 'खातों की सूची', daily: 'रोज़ का काम', stock: 'स्टॉक', moneyGroup: 'पैसा', setup: 'सेटअप', indents: 'कच्ची आमद', bookings: 'एडवांस बुकिंग', unloading: 'अनलोडिंग स्लिप', chittis: 'चिट्ठी बिल्टी', receipts: 'चिट्ठी वसूली', map: 'चैंबर नक्शा', takpatti: 'तकपट्टी', katai: 'कटाई', shifting: 'शिफ्टिंग / पलटाई', transfers: 'स्टॉक ट्रांसफर', samples: 'नमूना पर्ची', bardana: 'बारदाना', takada: 'तकादा', myBardana: 'बारदाना', mySales: 'मेरी बिक्री', home: 'होम', requests: 'अनुरोध', inward: 'आमद', lots: 'लॉट और स्टॉक', parties: 'पार्टी', sales: 'सौदा', gatePasses: 'गेट पास', loans: 'पेशगी', payments: 'भुगतान', ledger: 'खाता बही', rent: 'किराया', reports: 'रिपोर्ट', masters: 'मास्टर', settings: 'सेटिंग', money: 'पैसा', offers: 'प्रस्ताव', catalogue: 'बिक्री के लॉट', purchases: 'खरीद', dues: 'बकाया', notifications: 'सूचना', statement: 'खाता', logout: 'लॉग आउट', more: 'और', platform: 'प्लेटफ़ॉर्म', overview: 'कुल सारांश', stores: 'कोल्ड स्टोर', superAdmins: 'सुपर एडमिन', account: 'मेरा खाता' },
  store: { choose: 'कोल्ड स्टोर चुनें', count: '{{n}} कोल्ड स्टोर' },
  account: { title: 'मेरा खाता', password: 'पासवर्ड बदलें', current: 'अभी का पासवर्ड', new: 'नया पासवर्ड (8+ अक्षर)', again: 'नया पासवर्ड दोबारा', mismatch: 'दोनों पासवर्ड अलग हैं', change: 'पासवर्ड बदलें', changed: 'पासवर्ड बदल गया', saved: 'सेव हो गया' },
  common: { save: 'सेव करें', cancel: 'रद्द करें', close: 'बंद करें', search: 'खोजें', all: 'सभी', bags: 'बोरे', bagsCap: 'बोरे', date: 'तारीख', amount: 'रकम', rate: 'भाव', status: 'स्थिति', lot: 'लॉट', variety: 'किस्म', room: 'चैंबर', location: 'जगह', party: 'पार्टी', farmer: 'किसान', merchant: 'व्यापारी', village: 'गाँव', phone: 'फोन', note: 'टिप्पणी', print: 'प्रिंट', loading: 'लोड हो रहा है…', empty: 'अभी कुछ नहीं है', submit: 'भेजें', approve: 'स्वीकार करें', reject: 'अस्वीकार', balance: 'बाकी', weight: 'वज़न', perBag: 'प्रति बोरा', view: 'देखें', next: 'आगे', prev: 'पीछे', of: 'में से', yes: 'हाँ', no: 'नहीं', total: 'कुल', confirm: 'पक्का करें', edit: 'बदलें', add: 'जोड़ें', retry: 'फिर से', due: 'बकाया', paid: 'चुकाया', marka: 'मार्का', type: 'प्रकार', from: 'से', to: 'तक', mode: 'तरीका', reference: 'रेफ़रेंस', narration: 'विवरण' },
  status: { STORED: 'स्टोर में', SOLD: 'बिका', OUT: 'निकल गया', PENDING: 'बाकी', POSTED: 'स्वीकृत', REJECTED: 'अस्वीकृत', CANCELLED: 'रद्द', CONFIRMED: 'पक्का', DISPATCHED: 'भेजा गया', PAID: 'चुकता', OPEN: 'चालू', CLOSED: 'बंद', CONVERTED: 'आ गया', ARRIVED: 'आ गया', ISSUED: 'दिया गया', DONE: 'पूरा', ACTIVE: 'सक्रिय', INACTIVE: 'निष्क्रिय', DEAD: 'मृत', PART_PAID: 'कुछ चुकाया', OVERDUE: 'समय से ऊपर', IN_USE: 'इस्तेमाल में' },
  reqType: { DEPOSIT: 'माल जमा (आमद)', WITHDRAW: 'बोरे निकालें', LOAN: 'पेशगी', BUY: 'खरीद प्रस्ताव', DISPATCH: 'माल उठाना', TRANSPORT: 'गाड़ी', OTHER: 'अन्य' },
  kisan: {
    hello: 'नमस्ते, {{name}}', bagsIn: '{{room}} में आपके {{bags}} बोरे हैं', noBags: 'अभी स्टोर में कोई बोरा नहीं',
    hisaab: 'आपका हिसाब', payable: 'स्टोर आपको देगा', receivable: 'आपको स्टोर को देना है', settled: 'हिसाब बराबर',
    rentAccruing: 'किराया (बिल बाकी)', loanInterest: 'पेशगी पर ब्याज अब तक', ledger: 'खाते में बाकी',
    myLots: 'मेरे लॉट', newRequest: 'नया अनुरोध', offersWaiting: 'आपके लॉट पर {{count}} प्रस्ताव', timeline: 'हाल की गतिविधि',
    deposit: 'आलू जमा करें', withdraw: 'बोरे निकालें', loan: 'पेशगी माँगें', transport: 'गाड़ी बुक करें',
    accept: 'प्रस्ताव मानें', accepted: 'आपने माना', offerFrom: '{{name}} का प्रस्ताव',
    deposited: '{{bags}} जमा', sold: '{{bags}} बिके',
  },
  lot: { deposited: 'जमा किए', owner: 'मालिक', grading: 'ग्रेडिंग', catalogue: 'बिक्री सूची', listed: 'बिक्री में', rent: 'किराया', rentBilled: 'बिल बना', rentNotBilled: 'बिल बाकी', splitFrom: 'इससे अलग हुआ', parentLot: 'मूल लॉट', movements: 'स्टॉक की आवाजाही', parties: 'पार्टी', liftedBy: 'उठाने वाला', vehicle: 'गाड़ी', buyer: 'खरीदार', noLoan: 'इस लॉट पर कोई पेशगी नहीं', loanGiven: '{{amount}} दिए', rentBill: 'किराया बिल' },
  hisaab: { rentToBill: 'किराया (बिल बाकी)', interest: 'पेशगी ब्याज', openPrincipal: 'चालू पेशगी {{amount}} (बाकी में शामिल)' },
  merchant: { openSaudas: 'चालू सौदे', payable: 'देय', overdue: 'समय से ऊपर', nextDue: 'अगली तारीख', readyToLift: 'उठाने को तैयार', catalogue: 'बिक्री के लॉट', makeOffer: 'प्रस्ताव दें', liftRequest: 'माल उठाने का अनुरोध', onHold: 'रोक (पेशगी)', ageing: 'बकाया उम्र' },
}

export function initialLang(): 'hi' | 'en' {
  const saved = localStorage.getItem('ks.lang')
  return saved === 'en' || saved === 'hi' ? saved : 'hi'
}

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, hi: { translation: hi } },
  lng: initialLang(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
})

export function setLang(l: 'hi' | 'en') {
  localStorage.setItem('ks.lang', l)
  document.documentElement.lang = l
  void i18n.changeLanguage(l)
}

export default i18n
