export type Restaurant = {
  id: string;
  owner_id?: string;
  slug: string;
  name: string;
  logo_url: string | null;
  primary_color: string;
  schedule: string;
  whatsapp: string;
  tables_count: number;
  description: string;
  address: string;
  announcement: string;
  accepting_orders: boolean;
};

export type Banner = {
  id: string;
  restaurant_id: string;
  image_url: string;
  title: string;
  subtitle: string;
  active: boolean;
  position: number;
};

export type Category = { id: string; restaurant_id: string; name: string; position: number };

export type Dish = {
  id: string;
  restaurant_id: string;
  category_id: string;
  name: string;
  description: string;
  price: number;
  image_url: string | null;
  available: boolean;
  position: number;
};

export type OrderStatus = "nuevo" | "en_preparacion" | "entregado";

export type OrderItem = {
  id: string;
  name: string;
  unit_price: number;
  quantity: number;
  dishes?: { image_url: string | null } | null;
};

export type Order = {
  id: string;
  restaurant_id: string;
  table_number: number;
  status: OrderStatus;
  note: string;
  total: number;
  created_at: string;
  order_items?: OrderItem[];
};

export type CartLine = { dishId: string; name: string; price: number; quantity: number };
