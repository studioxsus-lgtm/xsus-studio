import {visualCases,visualTransport} from './v7-visual-intelligence-fixtures.mjs';
import {componentVisualCases,componentTransport} from './v7-component-intelligence-fixtures.mjs';
const requestTail={
 en:page=>'\nData collection: Inquiry requests\nFields: Name = text; Quantity = integer 1-10\nAccess: public requests\nRules: maximum 30\nBusiness rules: Accept only if Quantity <= 5\nCollection page: '+page,
 sq:page=>'\nKoleksion të dhënash: Kërkesa për vizita\nFushat: Emri = tekst; Sasia = numër i plotë 1-10\nAksesi: kërkesa publike\nRregullat: maksimum 30\nRregulla biznesi: Prano vetëm nëse Sasia <= 5\nFaqja e koleksionit: '+page,
 fr:page=>'\nCollection de données: Demandes de visite\nChamps: Nom = texte; Quantité = entier 1-10\nAccès: demandes publiques\nRègles: maximum 30\nRègles métier: Accepter seulement si Quantité <= 5\nPage de la collection: '+page
};
const pack=rows=>rows.map(([language,name,base,page])=>({language,name,prompt:base+requestTail[language](page)}));
export const universalSectors={
 restaurant:{cases:visualCases.slice(0,3),transport:visualTransport},
 museum:{cases:componentVisualCases.map(c=>({...c,prompt:c.base+'\n'+c.data})),transport:componentTransport},
 bakery:{transport:componentTransport,cases:pack([
 ['en','QA Bakery','Create a website for a bakery with 3 pages: Home, Menu, Contact. No online payments.','Contact'],
 ['sq','QA Furrë','Krijo website për një furrë buke me 3 faqe: Kreu, Menuja, Kontakt. Pa pagesa online.','Kontakt'],
 ['fr','QA Boulangerie','Créez un site pour une boulangerie avec 3 pages : Accueil, Menu, Contact. Sans paiement en ligne.','Contact']])},
 'online-shop':{transport:componentTransport,cases:pack([
 ['en','QA Online Shop','Create a website for an online shop with 3 pages: Home, Products, Contact. No online payments.','Contact'],
 ['sq','QA Dyqan','Krijo website për një dyqan online me 3 faqe: Kreu, Produktet, Kontakt. Pa pagesa online.','Kontakt'],
 ['fr','QA Boutique','Créez un site pour une boutique en ligne avec 3 pages : Accueil, Produits, Contact. Sans paiement en ligne.','Contact']])},
 hotel:{transport:componentTransport,cases:pack([
 ['en','QA Hotel','Create a website for a boutique hotel with 3 pages: Home, Rooms, Reservations. Reservation requests require owner confirmation. No online payments.','Reservations'],
 ['sq','QA Hotel SQ','Krijo website për një hotel me 3 faqe: Kreu, Dhomat, Rezervimet. Kërkesa për rezervime me konfirmim nga pronari. Pa pagesa online.','Rezervimet'],
 ['fr','QA Hôtel','Créez un site pour un hôtel avec 3 pages : Accueil, Chambres, Réservations. Demandes de réservation avec confirmation du propriétaire. Sans paiement en ligne.','Réservations']])},
 portfolio:{transport:componentTransport,cases:pack([
 ['en','QA Portfolio','Create a website for a photography portfolio with 3 pages: Home, Gallery, Contact. No online payments.','Contact'],
 ['sq','QA Portofol','Krijo website për një portofol fotografik me 3 faqe: Kreu, Galeria, Kontakt. Pa pagesa online.','Kontakt'],
 ['fr','QA Portfolio FR','Créez un site pour un portfolio de photographe avec 3 pages : Accueil, Galerie, Contact. Sans paiement en ligne.','Contact']])},
 education:{transport:componentTransport,cases:pack([
 ['en','QA School','Create a website for a school with 3 pages: Home, Courses, Contact. No online payments.','Contact'],
 ['sq','QA Shkollë','Krijo website për një shkollë me 3 faqe: Kreu, Kurset, Kontakt. Pa pagesa online.','Kontakt'],
 ['fr','QA École','Créez un site pour une école avec 3 pages : Accueil, Cours, Contact. Sans paiement en ligne.','Contact']])},
 professional:{transport:componentTransport,cases:pack([
 ['en','QA Clinic','Create a website for a dental clinic with 3 pages: Home, Services, Contact. No online payments.','Contact'],
 ['sq','QA Klinikë','Krijo website për një klinikë dentare me 3 faqe: Kreu, Shërbimet, Kontakt. Pa pagesa online.','Kontakt'],
 ['fr','QA Clinique','Créez un site pour une clinique dentaire avec 3 pages : Accueil, Services, Contact. Sans paiement en ligne.','Contact']])},
 appointments:{transport:componentTransport,cases:pack([
 ['en','QA Salon','Create a website for a hair salon with 3 pages: Home, Services, Appointments. Appointment requests require owner confirmation. No online payments.','Appointments'],
 ['sq','QA Parukeri','Krijo website për një parukeri me 3 faqe: Kreu, Shërbimet, Takimet. Kërkesat për takime konfirmohen nga pronari. Pa pagesa online.','Takimet'],
 ['fr','QA Salon FR','Créez un site pour un salon de coiffure avec 3 pages : Accueil, Services, Rendez-vous. Demandes avec confirmation du propriétaire. Sans paiement en ligne.','Rendez-vous']])}
};
