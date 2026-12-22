export type MenuCategoryId = 'bakery' | 'food' | 'fruits' | 'beverages';

export interface MenuCategoryMeta {
  id: MenuCategoryId;
  label: string;
  shortLabel: string;
  description: string;
}

export interface MenuItemData {
  id: string;
  name: string;
  category: MenuCategoryId;
  folderPath: string;
}

export interface GalleryItemData {
  id: string;
  title: string;
  categoryLabel: string;
  folderPath: string;
  defaultImage: string;
  objectPosition?: string;
}

export const BRAND_CONFIG = {
  name: 'JDB Bakery and Fruits Stall',
  shortName: 'JDB',
  heroHeading: 'Freshly Baked, Naturally Delicious – Taste the Happiness!',
  heroDescription:
    'Discover the joy of freshly baked treats, delicious food, refreshing fruits, and delightful flavours. Every bite brings happiness!',
  ownerHeading: 'Meet Our Owner',
  ownerDescription:
    'Behind every delicious experience is a passion for quality, freshness, and customer happiness. Welcome to JDB Bakery and Fruits Stall!',
  defaultOwnerName: 'DURGA RAO',
  footerCaption: 'JDB Bakery and Fruits Stall – Taste the Happiness!',
  whatsappNumberDisplay: '+91 90008 12617',
  whatsappDigits: '919000812617',
  whatsappDefaultMessage:
    'Hello JDB Bakery and Fruits Stall! I would like to know more about your available food items.',
  instagramHandle: 'jdb_foodcourt',
  instagramUrl: 'https://www.instagram.com/jdb_foodcourt?fqnt=cGgzYnpvOHgwMmRs',
  googleMapsUrl: 'https://maps.app.goo.gl/WNExzEECCFXyvse69?g_st=ac',
  heroBackground: '/src/assets/images/jdeb_hero_bakery_1797925899959.jpg',
  logoPath: '/images/logo.png',
  ownerPhotoPath: '/images/owner.jpg',
} as const;

export function getWhatsAppUrl(customMessage?: string): string {
  const text = encodeURIComponent(customMessage || BRAND_CONFIG.whatsappDefaultMessage);
  return `https://wa.me/${BRAND_CONFIG.whatsappDigits}?text=${text}`;
}

export const MENU_CATEGORIES: MenuCategoryMeta[] = [
  {
    id: 'bakery',
    label: 'Bakery Items',
    shortLabel: 'Bakery',
    description: 'Hand-finished cakes, pastries, and cupcakes made fresh.',
  },
];

export const MENU_ITEMS: MenuItemData[] = [
  // A. Bakery Items
  { id: 'cakes', name: 'Cakes', category: 'bakery', folderPath: '/images/bakery/cakes.jpg' },
  { id: 'pastries', name: 'Pastries', category: 'bakery', folderPath: '/images/bakery/pastries.jpg' },
  { id: 'cupcakes', name: 'Cupcakes', category: 'bakery', folderPath: '/images/bakery/cupcakes.jpg' },
];

export const GALLERY_ITEMS: GalleryItemData[] = [
  {
    id: 'gallery-bakery-products',
    title: 'Bakery Products',
    categoryLabel: 'Fresh from the Oven',
    folderPath: '/images/gallery/bakery-products.jpg',
    defaultImage: '/src/assets/images/jdeb_hero_bakery_1797925899959.jpg',
    objectPosition: 'center center',
  },
  {
    id: 'gallery-cakes-pastries',
    title: 'Cakes and Pastries',
    categoryLabel: 'Signature Sweets',
    folderPath: '/images/gallery/cakes-pastries.jpg',
    defaultImage: '/src/assets/images/jdeb_gallery_cakes_1797925900578.jpg',
    objectPosition: 'center center',
  },
  {
    id: 'gallery-food-preparation',
    title: 'Food Preparation',
    categoryLabel: 'Made to Order',
    folderPath: '/images/gallery/food-preparation.jpg',
    defaultImage: '/src/assets/images/jdeb_gallery_savory_1797925899967.jpg',
    objectPosition: 'center center',
  },
  {
    id: 'gallery-fresh-fruits',
    title: 'Fresh Fruits',
    categoryLabel: 'Naturally Vibrant',
    folderPath: '/images/gallery/fresh-fruits.jpg',
    defaultImage: '/src/assets/images/jdeb_gallery_fruits_1797925898496.jpg',
    objectPosition: 'center center',
  },
  {
    id: 'gallery-shop-interior',
    title: 'Shop Interior',
    categoryLabel: 'Warm Welcome',
    folderPath: '/images/gallery/shop-interior.jpg',
    defaultImage: '/src/assets/images/jdeb_hero_bakery_1797925899959.jpg',
    objectPosition: 'right center',
  },
  {
    id: 'gallery-special-food-items',
    title: 'Special Food Items',
    categoryLabel: 'House Refreshments',
    folderPath: '/images/gallery/special-food-items.jpg',
    defaultImage: '/src/assets/images/jdeb_gallery_beverages_1797925901693.jpg',
    objectPosition: 'center center',
  },
];

export const NAV_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'About Us', href: '#about' },
  { label: 'Our Menu', href: '#menu' },
  { label: 'Contact', href: '#contact' },
] as const;
