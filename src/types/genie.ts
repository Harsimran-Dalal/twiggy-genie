import type { z } from "zod";
import type {
  cartOutput,
  orderOutput,
  previewOutput,
} from "@/lib/commerce/output";
import type { SearchInput } from "@/lib/validators/commerce";

export type GenieState =
  | "IDLE"
  | "CLARIFYING"
  | "SEARCHING"
  | "CART_READY"
  | "AWAITING_CONFIRMATION"
  | "AWAITING_HIGH_VALUE_CONFIRMATION"
  | "ORDER_PLACED";
export type Constraints = Pick<
  SearchInput,
  | "diet"
  | "excluded_allergens"
  | "budget"
  | "max_delivery_eta"
  | "min_spice_level"
  | "max_spice_level"
>;
export type PendingApproval = {
  reference: string;
  expiresAt: string;
  sealed: string;
  stage: "first" | "second";
  quote: Quote;
};
export type GenieContext = {
  state: GenieState;
  constraints: Constraints;
  pending?: PendingApproval;
  lastOrderId?: string;
  suggestedDish?: string;
  suggestedQuantity?: number;
  recentChoices?: { dishId: string; quantity: number }[];
  unresolvedAllergen?: boolean;
  unverifiedAlliumExclusion?: boolean;
};
export type Cart = z.output<typeof cartOutput>;
type Preview = z.output<typeof previewOutput>;
export type Quote = Omit<Preview, "confirmation_id" | "restaurant"> & {
  restaurant: Omit<Preview["restaurant"], "open_hours">;
};
export type Order = z.output<typeof orderOutput>;
export type Recommendation = {
  image?: string;
  rating?: number;
  prep_minutes?: number;
  quantity?: number;
  total_price?: number;
  dish_id: string;
  restaurant_id: string;
  restaurant_name: string;
  name: string;
  price_inr: number;
  eta_minutes: number | null;
  spice_level: number;
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  allergens: string[];
};
export type RecommendationResult = Omit<
  Recommendation,
  "name" | "price_inr" | "eta_minutes" | "rating"
> & {
  dish_name: string;
  price: number; // INR, as returned by commerce
  eta: number | null; // minutes
  rating: number;
  image: string;
};
export type RecentConversation = { id: string; title: string };
export type HistoryEntry = { role: "user" | "assistant"; content: string };
export type ProviderName = "gemini" | "openrouter";
export type Usage = {
  input: number | null;
  output: number | null;
  cached: number | null;
};
export type Attempt = {
  provider: ProviderName;
  configuredModel: string;
  actualModel: string | null;
  latencyMs: number;
  firstTextMs: number | null;
  requests: number;
  outcome: "completed" | "failed";
  failure?: "quota" | "timeout" | "transient" | "rejected";
  usage: Usage | null;
};
export type GenieEvent =
  | { type: "text_delta"; delta: string }
  | { type: "tool_start"; name: string; actionId: number }
  | {
      type: "tool_result";
      name: string;
      actionId: number;
      ok: boolean;
      latencyMs: number;
      code?: string;
    }
  | { type: "cart_update"; cart: Cart }
  | { type: "recommendations"; dishes: RecommendationResult[] }
  | {
      type: "repeat_order";
      order: Pick<
        Order,
        "restaurant_name" | "items" | "order_id" | "restaurant_id"
      >;
    }
  | {
      type: "preview";
      quote: Quote;
      approval_id: string;
      stage: "first" | "second";
      expires_at: string;
    }
  | { type: "order_status"; order: Order }
  | { type: "error"; code: string; message: string }
  | {
      type: "done";
      conversation_id: string;
      state: GenieState;
      latencyMs: number;
      toolCalls: number;
      attempts: Attempt[];
    };
