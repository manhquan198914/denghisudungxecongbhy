import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const BookingInput = z.object({
  requester_name: z.string().trim().min(2).max(100),
  requester_phone: z.string().trim().regex(/^[0-9+\s().-]{8,20}$/),
  department: z.string().trim().min(1).max(100),
  start_time: z.string().min(1),
  end_time: z.string().min(1),
  pickup_location: z.string().trim().min(1).max(255),
  destination: z.string().trim().min(1).max(255),
  purpose: z.string().trim().min(1).max(500),
  passengers: z.number().int().min(1).max(60),
  notes: z.string().max(1000).optional().nullable(),
});

export const createBookingRequest = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => BookingInput.parse(d))
  .handler(async ({ data }) => {
    if (new Date(data.end_time) <= new Date(data.start_time)) {
      throw new Error("Thời gian về phải sau thời gian đi");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("booking_requests")
      .insert({ ...data, status: "pending" })
      .select("id, tracking_code")
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const lookupBooking = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ code: z.string().trim().min(4).max(32) }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("booking_requests")
      .select("*, vehicles(name, plate_number), drivers(full_name, phone)")
      .eq("tracking_code", data.code.toUpperCase())
      .maybeSingle();
    if (error) throw new Error(error.message);
    return row;
  });
