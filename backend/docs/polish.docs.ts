// docs/polish.docs.ts
// Generated to close the Swagger gaps found in the production-readiness audit.
export default {
    "/settings": {
        "get": {
            "tags": [
                "Settings"
            ],
            "summary": "Every setting, defaults merged with overrides",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "description": "Requires `settings:write`. `isDefault` marks values that have never been overridden.",
            "parameters": [
                {
                    "name": "group",
                    "in": "query",
                    "schema": {
                        "type": "string"
                    },
                    "description": "Filter to one group, e.g. `orders`"
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/settings/{key}": {
        "patch": {
            "tags": [
                "Settings"
            ],
            "summary": "Override one setting",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "description": "The value is coerced to the type declared for that key. Audited.",
            "parameters": [
                {
                    "name": "key",
                    "in": "path",
                    "schema": {
                        "type": "string"
                    },
                    "required": true
                }
            ],
            "requestBody": {
                "required": true,
                "content": {
                    "application/json": {
                        "schema": {
                            "type": "object",
                            "required": [
                                "value"
                            ],
                            "properties": {
                                "value": {}
                            }
                        }
                    }
                }
            },
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        },
        "delete": {
            "tags": [
                "Settings"
            ],
            "summary": "Drop the override and restore the default",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "parameters": [
                {
                    "name": "key",
                    "in": "path",
                    "schema": {
                        "type": "string"
                    },
                    "required": true
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/tax/classes": {
        "get": {
            "tags": [
                "Tax"
            ],
            "summary": "Tax classes",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        },
        "post": {
            "tags": [
                "Tax"
            ],
            "summary": "Create a tax class",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "description": "Marking one default demotes the others.",
            "requestBody": {
                "required": true,
                "content": {
                    "application/json": {
                        "schema": {
                            "type": "object",
                            "required": [
                                "name",
                                "code"
                            ],
                            "properties": {
                                "name": {
                                    "type": "string"
                                },
                                "code": {
                                    "type": "string"
                                },
                                "isDefault": {
                                    "type": "boolean"
                                }
                            }
                        }
                    }
                }
            },
            "responses": {
                "201": {
                    "description": "Created"
                },
                "409": {
                    "description": "Code already used"
                }
            }
        }
    },
    "/tax/classes/{taxClassId}": {
        "delete": {
            "tags": [
                "Tax"
            ],
            "summary": "Delete a tax class",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "description": "Refused while rates still reference it.",
            "parameters": [
                {
                    "name": "taxClassId",
                    "in": "path",
                    "schema": {
                        "type": "string"
                    },
                    "required": true
                }
            ],
            "responses": {
                "200": {
                    "description": "Deleted"
                },
                "409": {
                    "description": "Rates still attached"
                }
            }
        }
    },
    "/tax/rates": {
        "get": {
            "tags": [
                "Tax"
            ],
            "summary": "Tax rates with their class",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        },
        "post": {
            "tags": [
                "Tax"
            ],
            "summary": "Create a rate",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "description": "Resolution prefers country+region over country over the `*` wildcard.",
            "requestBody": {
                "required": true,
                "content": {
                    "application/json": {
                        "schema": {
                            "type": "object",
                            "required": [
                                "taxClass",
                                "country",
                                "rate",
                                "name"
                            ],
                            "properties": {
                                "taxClass": {
                                    "type": "string"
                                },
                                "country": {
                                    "type": "string",
                                    "description": "ISO-3166 alpha-2, or *"
                                },
                                "region": {
                                    "type": "string"
                                },
                                "rate": {
                                    "type": "number"
                                },
                                "name": {
                                    "type": "string"
                                }
                            }
                        }
                    }
                }
            },
            "responses": {
                "201": {
                    "description": "Created"
                }
            }
        }
    },
    "/tax/rates/{rateId}": {
        "patch": {
            "tags": [
                "Tax"
            ],
            "summary": "Update a rate",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "parameters": [
                {
                    "name": "rateId",
                    "in": "path",
                    "schema": {
                        "type": "string"
                    },
                    "required": true
                }
            ],
            "requestBody": {
                "required": true,
                "content": {
                    "application/json": {
                        "schema": {
                            "type": "object",
                            "properties": {
                                "rate": {
                                    "type": "number"
                                },
                                "name": {
                                    "type": "string"
                                },
                                "isActive": {
                                    "type": "boolean"
                                }
                            }
                        }
                    }
                }
            },
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        },
        "delete": {
            "tags": [
                "Tax"
            ],
            "summary": "Delete a rate",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "parameters": [
                {
                    "name": "rateId",
                    "in": "path",
                    "schema": {
                        "type": "string"
                    },
                    "required": true
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/shipping/quote": {
        "get": {
            "tags": [
                "Shipping"
            ],
            "summary": "Delivery options for a destination",
            "security": [],
            "description": "Public, so a cart can show delivery before sign-in. An empty list means the shop does not deliver there \u2014 it does not mean free.",
            "parameters": [
                {
                    "name": "country",
                    "in": "query",
                    "schema": {
                        "type": "string"
                    },
                    "required": true
                },
                {
                    "name": "subtotalCents",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    },
                    "required": true
                },
                {
                    "name": "weightGrams",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/shipping/zones": {
        "get": {
            "tags": [
                "Shipping"
            ],
            "summary": "Zones",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        },
        "post": {
            "tags": [
                "Shipping"
            ],
            "summary": "Create a zone",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "requestBody": {
                "required": true,
                "content": {
                    "application/json": {
                        "schema": {
                            "type": "object",
                            "required": [
                                "name",
                                "countries"
                            ],
                            "properties": {
                                "name": {
                                    "type": "string"
                                },
                                "countries": {
                                    "type": "array",
                                    "items": {
                                        "type": "string"
                                    }
                                },
                                "regions": {
                                    "type": "array",
                                    "items": {
                                        "type": "string"
                                    }
                                }
                            }
                        }
                    }
                }
            },
            "responses": {
                "201": {
                    "description": "Created"
                }
            }
        }
    },
    "/shipping/zones/{zoneId}": {
        "patch": {
            "tags": [
                "Shipping"
            ],
            "summary": "Update a zone",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "parameters": [
                {
                    "name": "zoneId",
                    "in": "path",
                    "schema": {
                        "type": "string"
                    },
                    "required": true
                }
            ],
            "requestBody": {
                "required": true,
                "content": {
                    "application/json": {
                        "schema": {
                            "type": "object",
                            "properties": {
                                "name": {
                                    "type": "string"
                                },
                                "countries": {
                                    "type": "array",
                                    "items": {
                                        "type": "string"
                                    }
                                },
                                "isActive": {
                                    "type": "boolean"
                                }
                            }
                        }
                    }
                }
            },
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        },
        "delete": {
            "tags": [
                "Shipping"
            ],
            "summary": "Delete a zone",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "parameters": [
                {
                    "name": "zoneId",
                    "in": "path",
                    "schema": {
                        "type": "string"
                    },
                    "required": true
                }
            ],
            "responses": {
                "200": {
                    "description": "Deleted"
                },
                "409": {
                    "description": "Methods still attached"
                }
            }
        }
    },
    "/shipping/methods": {
        "get": {
            "tags": [
                "Shipping"
            ],
            "summary": "Methods with their zone",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        },
        "post": {
            "tags": [
                "Shipping"
            ],
            "summary": "Create a method",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "description": "`flat` charges one price; `weight` adds `perKiloCents` above the first kilo. `freeAboveCents` of 0 disables the threshold.",
            "requestBody": {
                "required": true,
                "content": {
                    "application/json": {
                        "schema": {
                            "type": "object",
                            "required": [
                                "zone",
                                "name",
                                "priceCents",
                                "minDeliveryDays",
                                "maxDeliveryDays"
                            ],
                            "properties": {
                                "zone": {
                                    "type": "string"
                                },
                                "name": {
                                    "type": "string"
                                },
                                "description": {
                                    "type": "string"
                                },
                                "pricingType": {
                                    "type": "string",
                                    "enum": [
                                        "flat",
                                        "weight"
                                    ]
                                },
                                "priceCents": {
                                    "type": "integer"
                                },
                                "perKiloCents": {
                                    "type": "integer"
                                },
                                "minDeliveryDays": {
                                    "type": "integer"
                                },
                                "maxDeliveryDays": {
                                    "type": "integer"
                                },
                                "freeAboveCents": {
                                    "type": "integer"
                                }
                            }
                        }
                    }
                }
            },
            "responses": {
                "201": {
                    "description": "Created"
                }
            }
        }
    },
    "/shipping/methods/{methodId}": {
        "patch": {
            "tags": [
                "Shipping"
            ],
            "summary": "Update a method",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "parameters": [
                {
                    "name": "methodId",
                    "in": "path",
                    "schema": {
                        "type": "string"
                    },
                    "required": true
                }
            ],
            "requestBody": {
                "required": true,
                "content": {
                    "application/json": {
                        "schema": {
                            "type": "object",
                            "properties": {
                                "priceCents": {
                                    "type": "integer"
                                },
                                "isActive": {
                                    "type": "boolean"
                                },
                                "name": {
                                    "type": "string"
                                }
                            }
                        }
                    }
                }
            },
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        },
        "delete": {
            "tags": [
                "Shipping"
            ],
            "summary": "Delete a method",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "parameters": [
                {
                    "name": "methodId",
                    "in": "path",
                    "schema": {
                        "type": "string"
                    },
                    "required": true
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/returns": {
        "post": {
            "tags": [
                "Returns"
            ],
            "summary": "Open a return against order lines",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "description": "Delivered orders only, inside the configured window, capped by what is left after earlier requests.",
            "requestBody": {
                "required": true,
                "content": {
                    "application/json": {
                        "schema": {
                            "type": "object",
                            "required": [
                                "orderId",
                                "items"
                            ],
                            "properties": {
                                "orderId": {
                                    "type": "string"
                                },
                                "items": {
                                    "type": "array",
                                    "items": {
                                        "type": "object",
                                        "properties": {
                                            "productId": {
                                                "type": "string"
                                            },
                                            "quantity": {
                                                "type": "integer"
                                            },
                                            "reason": {
                                                "type": "string",
                                                "enum": [
                                                    "damaged",
                                                    "wrong_item",
                                                    "not_as_described",
                                                    "changed_mind",
                                                    "arrived_late",
                                                    "other"
                                                ]
                                            }
                                        }
                                    }
                                },
                                "comment": {
                                    "type": "string"
                                }
                            }
                        }
                    }
                }
            },
            "responses": {
                "201": {
                    "description": "Created"
                },
                "400": {
                    "description": "Window closed, quantity exceeded, or order not delivered"
                }
            }
        },
        "get": {
            "tags": [
                "Returns"
            ],
            "summary": "Return requests",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "description": "Scoped: a customer sees their own, `return:read.any` sees all.",
            "parameters": [
                {
                    "name": "page",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                },
                {
                    "name": "limit",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                },
                {
                    "name": "status",
                    "in": "query",
                    "schema": {
                        "type": "string"
                    }
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/returns/{returnId}": {
        "get": {
            "tags": [
                "Returns"
            ],
            "summary": "One return request",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "parameters": [
                {
                    "name": "returnId",
                    "in": "path",
                    "schema": {
                        "type": "string"
                    },
                    "required": true
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/returns/{returnId}/decision": {
        "post": {
            "tags": [
                "Returns"
            ],
            "summary": "Approve or reject",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "description": "Requires `return:decide`.",
            "parameters": [
                {
                    "name": "returnId",
                    "in": "path",
                    "schema": {
                        "type": "string"
                    },
                    "required": true
                }
            ],
            "requestBody": {
                "required": true,
                "content": {
                    "application/json": {
                        "schema": {
                            "type": "object",
                            "required": [
                                "approved"
                            ],
                            "properties": {
                                "approved": {
                                    "type": "boolean"
                                },
                                "note": {
                                    "type": "string"
                                }
                            }
                        }
                    }
                }
            },
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/returns/{returnId}/receipt": {
        "post": {
            "tags": [
                "Returns"
            ],
            "summary": "Mark the goods as arrived",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "description": "Nothing is refunded or restocked at this step.",
            "parameters": [
                {
                    "name": "returnId",
                    "in": "path",
                    "schema": {
                        "type": "string"
                    },
                    "required": true
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/returns/{returnId}/inspection": {
        "post": {
            "tags": [
                "Returns"
            ],
            "summary": "Inspect and decide each item's fate",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "description": "`restock` returns the unit to sellable stock, `damaged` writes it off. Both are refunded \u2014 the disposition governs stock, not the money.",
            "parameters": [
                {
                    "name": "returnId",
                    "in": "path",
                    "schema": {
                        "type": "string"
                    },
                    "required": true
                }
            ],
            "requestBody": {
                "required": true,
                "content": {
                    "application/json": {
                        "schema": {
                            "type": "object",
                            "required": [
                                "decisions"
                            ],
                            "properties": {
                                "decisions": {
                                    "type": "array",
                                    "items": {
                                        "type": "object",
                                        "properties": {
                                            "productId": {
                                                "type": "string"
                                            },
                                            "disposition": {
                                                "type": "string",
                                                "enum": [
                                                    "restock",
                                                    "damaged"
                                                ]
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            },
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/returns/{returnId}/refund": {
        "post": {
            "tags": [
                "Returns"
            ],
            "summary": "Record the refund",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "description": "Requires `payment:refund` \u2014 deciding a return and moving money are separate permissions. Records the provider reference; it does not call Stripe.",
            "parameters": [
                {
                    "name": "returnId",
                    "in": "path",
                    "schema": {
                        "type": "string"
                    },
                    "required": true
                }
            ],
            "requestBody": {
                "required": true,
                "content": {
                    "application/json": {
                        "schema": {
                            "type": "object",
                            "properties": {
                                "reference": {
                                    "type": "string"
                                },
                                "amount": {
                                    "type": "number"
                                }
                            }
                        }
                    }
                }
            },
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/notification": {
        "get": {
            "tags": [
                "Notifications"
            ],
            "summary": "The caller's in-app feed",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "parameters": [
                {
                    "name": "page",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                },
                {
                    "name": "limit",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/notification/history": {
        "get": {
            "tags": [
                "Notifications"
            ],
            "summary": "Every send with its delivery status",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "description": "Requires `user:read`.",
            "parameters": [
                {
                    "name": "page",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                },
                {
                    "name": "limit",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                },
                {
                    "name": "template",
                    "in": "query",
                    "schema": {
                        "type": "string"
                    }
                },
                {
                    "name": "status",
                    "in": "query",
                    "schema": {
                        "type": "string"
                    }
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/notification/read-all": {
        "patch": {
            "tags": [
                "Notifications"
            ],
            "summary": "Mark every unread item as read",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/notification/{notificationId}/read": {
        "patch": {
            "tags": [
                "Notifications"
            ],
            "summary": "Mark one as read",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "parameters": [
                {
                    "name": "notificationId",
                    "in": "path",
                    "schema": {
                        "type": "string"
                    },
                    "required": true
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/loyalty": {
        "get": {
            "tags": [
                "Loyalty"
            ],
            "summary": "The caller's balance and ledger",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "description": "Balance is the sum of the transactions, never a stored counter.",
            "parameters": [
                {
                    "name": "page",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                },
                {
                    "name": "limit",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/loyalty/adjust": {
        "post": {
            "tags": [
                "Loyalty"
            ],
            "summary": "Manual points adjustment",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "description": "Requires `loyalty:adjust`. Audited. Refused when it would leave a negative balance.",
            "requestBody": {
                "required": true,
                "content": {
                    "application/json": {
                        "schema": {
                            "type": "object",
                            "required": [
                                "userId",
                                "points"
                            ],
                            "properties": {
                                "userId": {
                                    "type": "string"
                                },
                                "points": {
                                    "type": "integer"
                                },
                                "note": {
                                    "type": "string"
                                }
                            }
                        }
                    }
                }
            },
            "responses": {
                "201": {
                    "description": "Recorded"
                }
            }
        }
    },
    "/loyalty/{userId}": {
        "get": {
            "tags": [
                "Loyalty"
            ],
            "summary": "Another customer's ledger",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "parameters": [
                {
                    "name": "userId",
                    "in": "path",
                    "schema": {
                        "type": "string"
                    },
                    "required": true
                },
                {
                    "name": "page",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                },
                {
                    "name": "limit",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/wallet": {
        "get": {
            "tags": [
                "Wallet"
            ],
            "summary": "The caller's store credit",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "parameters": [
                {
                    "name": "page",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                },
                {
                    "name": "limit",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/wallet/adjust": {
        "post": {
            "tags": [
                "Wallet"
            ],
            "summary": "Credit or debit a wallet",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "description": "Requires `wallet:adjust`. Always audited \u2014 this is money on the balance sheet.",
            "requestBody": {
                "required": true,
                "content": {
                    "application/json": {
                        "schema": {
                            "type": "object",
                            "required": [
                                "userId",
                                "amount",
                                "direction"
                            ],
                            "properties": {
                                "userId": {
                                    "type": "string"
                                },
                                "amount": {
                                    "type": "integer"
                                },
                                "direction": {
                                    "type": "string",
                                    "enum": [
                                        "credit",
                                        "debit"
                                    ]
                                },
                                "note": {
                                    "type": "string"
                                }
                            }
                        }
                    }
                }
            },
            "responses": {
                "201": {
                    "description": "Recorded"
                }
            }
        }
    },
    "/wallet/{userId}": {
        "get": {
            "tags": [
                "Wallet"
            ],
            "summary": "Another customer's wallet",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "parameters": [
                {
                    "name": "userId",
                    "in": "path",
                    "schema": {
                        "type": "string"
                    },
                    "required": true
                },
                {
                    "name": "page",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                },
                {
                    "name": "limit",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/giftcard": {
        "get": {
            "tags": [
                "Gift cards"
            ],
            "summary": "Issued cards with their remaining balance",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "parameters": [
                {
                    "name": "page",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                },
                {
                    "name": "limit",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        },
        "post": {
            "tags": [
                "Gift cards"
            ],
            "summary": "Issue a card",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "description": "The plaintext code is returned **once** and cannot be recovered \u2014 only its hash is stored.",
            "requestBody": {
                "required": true,
                "content": {
                    "application/json": {
                        "schema": {
                            "type": "object",
                            "required": [
                                "amount"
                            ],
                            "properties": {
                                "amount": {
                                    "type": "integer"
                                },
                                "currency": {
                                    "type": "string"
                                },
                                "issuedTo": {
                                    "type": "string"
                                },
                                "expiresAt": {
                                    "type": "string",
                                    "format": "date"
                                }
                            }
                        }
                    }
                }
            },
            "responses": {
                "201": {
                    "description": "Created; the response carries the code"
                }
            }
        }
    },
    "/giftcard/check": {
        "post": {
            "tags": [
                "Gift cards"
            ],
            "summary": "Check a balance",
            "security": [],
            "description": "Rate limited: a bearer instrument without a throttle is a brute-force surface with money behind it.",
            "requestBody": {
                "required": true,
                "content": {
                    "application/json": {
                        "schema": {
                            "type": "object",
                            "required": [
                                "code"
                            ],
                            "properties": {
                                "code": {
                                    "type": "string"
                                }
                            }
                        }
                    }
                }
            },
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/giftcard/redeem": {
        "post": {
            "tags": [
                "Gift cards"
            ],
            "summary": "Redeem into the wallet",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "description": "Moves the whole remaining balance to store credit, so a partial balance is not lost.",
            "requestBody": {
                "required": true,
                "content": {
                    "application/json": {
                        "schema": {
                            "type": "object",
                            "required": [
                                "code"
                            ],
                            "properties": {
                                "code": {
                                    "type": "string"
                                }
                            }
                        }
                    }
                }
            },
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/giftcard/{giftCardId}": {
        "delete": {
            "tags": [
                "Gift cards"
            ],
            "summary": "Deactivate a card",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "parameters": [
                {
                    "name": "giftCardId",
                    "in": "path",
                    "schema": {
                        "type": "string"
                    },
                    "required": true
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/search": {
        "get": {
            "tags": [
                "Search"
            ],
            "summary": "Filtered product search with facets",
            "security": [],
            "description": "Facet counts exclude their own dimension, which keeps every option visible after one is selected.",
            "parameters": [
                {
                    "name": "keyword",
                    "in": "query",
                    "schema": {
                        "type": "string"
                    }
                },
                {
                    "name": "category",
                    "in": "query",
                    "schema": {
                        "type": "string"
                    }
                },
                {
                    "name": "brand",
                    "in": "query",
                    "schema": {
                        "type": "string"
                    }
                },
                {
                    "name": "minPrice",
                    "in": "query",
                    "schema": {
                        "type": "number"
                    }
                },
                {
                    "name": "maxPrice",
                    "in": "query",
                    "schema": {
                        "type": "number"
                    }
                },
                {
                    "name": "minRating",
                    "in": "query",
                    "schema": {
                        "type": "number"
                    }
                },
                {
                    "name": "inStock",
                    "in": "query",
                    "schema": {
                        "type": "boolean"
                    }
                },
                {
                    "name": "sort",
                    "in": "query",
                    "schema": {
                        "type": "string"
                    },
                    "description": "relevance | newest | price_asc | price_desc | rating | bestselling"
                },
                {
                    "name": "page",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                },
                {
                    "name": "limit",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/search/suggest": {
        "get": {
            "tags": [
                "Search"
            ],
            "summary": "Prefix suggestions",
            "security": [],
            "parameters": [
                {
                    "name": "q",
                    "in": "query",
                    "schema": {
                        "type": "string"
                    },
                    "required": true
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/report/sales": {
        "get": {
            "tags": [
                "Reports"
            ],
            "summary": "Revenue and orders with a period comparison",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "description": "Empty days are filled, because a chart with gaps misrepresents the trend.",
            "parameters": [
                {
                    "name": "days",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/report/products": {
        "get": {
            "tags": [
                "Reports"
            ],
            "summary": "Best sellers",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "parameters": [
                {
                    "name": "days",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                },
                {
                    "name": "limit",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/report/customers": {
        "get": {
            "tags": [
                "Reports"
            ],
            "summary": "Highest spenders",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "parameters": [
                {
                    "name": "days",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                },
                {
                    "name": "limit",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/report/categories": {
        "get": {
            "tags": [
                "Reports"
            ],
            "summary": "Revenue by category",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "parameters": [
                {
                    "name": "days",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/report/also-bought/{productId}": {
        "get": {
            "tags": [
                "Reports"
            ],
            "summary": "Frequently bought together",
            "security": [],
            "description": "Co-purchase counts from order lines \u2014 a GROUP BY, not a model.",
            "parameters": [
                {
                    "name": "productId",
                    "in": "path",
                    "schema": {
                        "type": "string"
                    },
                    "required": true
                },
                {
                    "name": "limit",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/audit": {
        "get": {
            "tags": [
                "Audit"
            ],
            "summary": "The audit trail",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "description": "Read only; there is no write endpoint. Rows are written by services inside the action they describe.",
            "parameters": [
                {
                    "name": "page",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                },
                {
                    "name": "limit",
                    "in": "query",
                    "schema": {
                        "type": "integer"
                    }
                },
                {
                    "name": "action",
                    "in": "query",
                    "schema": {
                        "type": "string"
                    }
                },
                {
                    "name": "resourceType",
                    "in": "query",
                    "schema": {
                        "type": "string"
                    }
                },
                {
                    "name": "actorId",
                    "in": "query",
                    "schema": {
                        "type": "string"
                    }
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/health/live": {
        "get": {
            "tags": [
                "Health"
            ],
            "summary": "Liveness",
            "security": [],
            "description": "Touches nothing external on purpose: a probe that checks the database restarts every pod when the database has a slow minute.",
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/health/ready": {
        "get": {
            "tags": [
                "Health"
            ],
            "summary": "Readiness",
            "security": [],
            "description": "Checks the database and answers 503 when it cannot serve.",
            "responses": {
                "200": {
                    "description": "Ready"
                },
                "503": {
                    "description": "Degraded"
                }
            }
        }
    },
    "/subCategory": {
        "get": {
            "tags": [
                "SubCategory"
            ],
            "summary": "Every subcategory",
            "security": [],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    },
    "/subCategory/{subCategoryId}": {
        "patch": {
            "tags": [
                "SubCategory"
            ],
            "summary": "Update a subcategory",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "parameters": [
                {
                    "name": "subCategoryId",
                    "in": "path",
                    "schema": {
                        "type": "string"
                    },
                    "required": true
                }
            ],
            "requestBody": {
                "required": true,
                "content": {
                    "multipart/form-data": {
                        "schema": {
                            "type": "object",
                            "properties": {
                                "name": {
                                    "type": "string"
                                },
                                "categoryId": {
                                    "type": "string"
                                },
                                "image": {
                                    "type": "string",
                                    "format": "binary"
                                }
                            }
                        }
                    }
                }
            },
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        },
        "delete": {
            "tags": [
                "SubCategory"
            ],
            "summary": "Delete a subcategory",
            "security": [
                {
                    "bearerAuth": []
                }
            ],
            "parameters": [
                {
                    "name": "subCategoryId",
                    "in": "path",
                    "schema": {
                        "type": "string"
                    },
                    "required": true
                }
            ],
            "responses": {
                "200": {
                    "description": "OK"
                }
            }
        }
    }
};
