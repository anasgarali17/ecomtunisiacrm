-- RPC function: atomically append an inbound Messenger message to ai_conversations.
-- Called by the n8n webhook receiver via POST /rest/v1/rpc/append_message_to_conversation.

create or replace function public.append_message_to_conversation(
  p_psid text,
  p_page_id text,
  p_sender text,
  p_message text,
  p_timestamp timestamptz
) returns void
language plpgsql
security definer
as $$
declare
  msg jsonb := jsonb_build_object(
    'sender', p_sender,
    'message', p_message,
    'timestamp', p_timestamp
  );
begin
  insert into public.ai_conversations (psid, page_id, conversation, last_message, updated_at, status)
  values (p_psid, p_page_id, jsonb_build_array(msg), p_message, p_timestamp, 'open')
  on conflict (psid) do update set
    conversation = coalesce(public.ai_conversations.conversation, '[]'::jsonb) || jsonb_build_array(msg),
    last_message = p_message,
    updated_at   = p_timestamp,
    page_id      = coalesce(public.ai_conversations.page_id, p_page_id);
end;
$$;
