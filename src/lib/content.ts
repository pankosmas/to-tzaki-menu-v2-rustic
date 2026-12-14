import menuData from "../data/menu.json" with { type: "json" };
import restaurantData from "../data/restaurant.json" with { type: "json" };
import allergensData from "../data/allergens.json" with { type: "json" };
import { legendSchema, menuSchema, restaurantSchema } from "./schema.ts";

export const menu = menuSchema.parse(menuData);
export const restaurant = restaurantSchema.parse(restaurantData);
export const allergens = legendSchema.parse(allergensData);
