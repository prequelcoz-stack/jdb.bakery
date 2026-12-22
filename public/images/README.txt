JDB Bakery and Fruits Stall – Image Upload Folder Guide
========================================================

Drop your real photographs into these folders using the exact filenames below,
then list their relative paths (starting with "/images/...") inside
public/images/manifest.json so the website displays them automatically
without modifying any React code.

Root:
  logo.png
  owner.jpg

bakery/
  cakes.jpg
  pastries.jpg
  cupcakes.jpg
  biscuits.jpg
  cookies.jpg
  puffs.jpg
  bread.jpg
  donuts.jpg

food/
  fast-food.jpg
  sandwiches.jpg
  burgers.jpg
  pizza.jpg
  snacks.jpg
  other-food.jpg

fruits/
  fresh-seasonal-fruits.jpg
  fruit-bowls.jpg
  fresh-fruit-juices.jpg
  fruit-salads.jpg

beverages/
  milkshakes.jpg
  cool-drinks.jpg
  fresh-juices.jpg
  other-refreshments.jpg

gallery/
  bakery-products.jpg
  cakes-pastries.jpg
  food-preparation.jpg
  fresh-fruits.jpg
  shop-interior.jpg
  special-food-items.jpg

Example manifest.json entry:
{
  "files": {
    "logo": "/images/logo.png",
    "owner": "/images/owner.jpg",
    "cakes": "/images/bakery/cakes.jpg"
  }
}

You can also upload images directly in the browser using the "Manage Photos & Prices"
button inside the Owner or Menu section to preview and save changes immediately.
