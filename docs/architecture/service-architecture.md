# Service architecture

Instantiate services per provider. Abort requests on cancellation and discard late responses even if the transport ignores abort. Keep storage adapters optional for SSR. Version records and specify expiry, invalidation and graph restoration before persisting. Test with fake time and fixture transports.
