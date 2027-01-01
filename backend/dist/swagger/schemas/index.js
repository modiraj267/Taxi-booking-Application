"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.swaggerSchemas = void 0;
exports.swaggerSchemas = {
    ApiError: {
        type: 'object',
        properties: {
            code: { type: 'string', example: 'VALIDATION_ERROR' },
            message: { type: 'string', example: 'Validation failed' },
            statusCode: { type: 'integer', example: 400 },
            retryAfterSeconds: { type: 'integer', nullable: true },
            requestId: { type: 'string', format: 'uuid' },
            timestamp: { type: 'string', format: 'date-time' },
            path: { type: 'string', example: '/api/v1/auth/send-otp' },
        },
    },
    AuthUser: {
        type: 'object',
        properties: {
            id: { type: 'string', format: 'uuid' },
            fullName: { type: 'string', nullable: true, example: 'Aarav Patel' },
            firstName: { type: 'string', nullable: true, example: 'Aarav' },
            lastName: { type: 'string', nullable: true, example: 'Patel' },
            maskedPhone: { type: 'string', example: '+91 ••• ••• 0001' },
            email: { type: 'string', nullable: true, example: 'aarav@example.com' },
            promoCode: { type: 'string', nullable: true, example: 'WELCOME50' },
            isProfileComplete: { type: 'boolean', example: true },
            accountStatus: { type: 'string', enum: ['ACTIVE', 'SUSPENDED', 'BLOCKED'] },
            roles: { type: 'array', items: { type: 'string', enum: ['CUSTOMER', 'DRIVER'] } },
            appType: { type: 'string', enum: ['CUSTOMER', 'DRIVER'] },
            driverStatus: { type: 'string', enum: ['PENDING_VERIFICATION', 'VERIFIED', 'SUSPENDED'], nullable: true },
            isDriverVerified: { type: 'boolean', nullable: true },
            city: { type: 'string', nullable: true, example: 'Ahmedabad' },
            createdAt: { type: 'string', format: 'date-time' },
        },
    },
    OtpChallengeResponse: {
        type: 'object',
        properties: {
            challengeId: { type: 'string', format: 'uuid' },
            appType: { type: 'string', enum: ['CUSTOMER', 'DRIVER'] },
            channel: { type: 'string', enum: ['PHONE', 'EMAIL'] },
            maskedPhone: { type: 'string', example: '+91 ••• ••• 0001' },
            maskedEmail: { type: 'string', example: 'dr***@example.com', nullable: true },
            deliveryMode: { type: 'string', enum: ['CONSOLE', 'SMS', 'EMAIL'] },
            expiresAt: { type: 'string', format: 'date-time' },
            resendAvailableAt: { type: 'string', format: 'date-time' },
            serverTime: { type: 'string', format: 'date-time' },
        },
    },
    AuthSessionResponse: {
        type: 'object',
        properties: {
            accessToken: { type: 'string', example: '<jwt-access-token>' },
            refreshToken: { type: 'string', example: '<opaque-refresh-token>' },
            expiresIn: { type: 'integer', example: 900 },
            user: { $ref: '#/components/schemas/AuthUser' },
        },
    },
    AdminUser: {
        type: 'object',
        properties: {
            id: { type: 'string', format: 'uuid' },
            email: { type: 'string', format: 'email' },
            fullName: { type: 'string' },
            role: { type: 'string', enum: ['SUPER_ADMIN', 'ADMIN', 'READ_ONLY'] },
        },
    },
    Coordinate: {
        type: 'object',
        required: ['lat', 'lng'],
        properties: {
            lat: { type: 'number', minimum: -90, maximum: 90, example: 23.0225 },
            lng: { type: 'number', minimum: -180, maximum: 180, example: 72.5714 },
        },
    },
    MapsAutocompleteItem: {
        type: 'object',
        properties: {
            placeId: { type: 'string', example: 'osm:N12345' },
            title: { type: 'string', example: 'Sardar Vallabhbhai Patel International Airport' },
            subtitle: { type: 'string', example: 'Hansol, Ahmedabad, Gujarat' },
            address: { type: 'string', example: 'Airport Road, Hansol, Ahmedabad, Gujarat 380003, India' },
            city: { type: 'string', nullable: true, example: 'Ahmedabad' },
            postalCode: { type: 'string', nullable: true, example: '380003' },
            lat: { type: 'number', example: 23.0734 },
            lng: { type: 'number', example: 72.6266 },
            distanceMeters: { type: 'integer', nullable: true, example: 8200 },
        },
    },
    MapsAutocompleteResponse: {
        type: 'object',
        properties: {
            items: {
                type: 'array',
                items: { $ref: '#/components/schemas/MapsAutocompleteItem' },
            },
        },
    },
    MapsPlaceDetailsResponse: {
        type: 'object',
        properties: {
            placeId: { type: 'string', example: 'osm:N12345' },
            name: { type: 'string', example: 'Airport' },
            address: { type: 'string', example: 'Airport Road, Hansol, Ahmedabad, Gujarat 380003, India' },
            city: { type: 'string', nullable: true, example: 'Ahmedabad' },
            postalCode: { type: 'string', nullable: true, example: '380003' },
            lat: { type: 'number', example: 23.0734 },
            lng: { type: 'number', example: 72.6266 },
        },
    },
    MapsReverseGeocodeResponse: {
        type: 'object',
        properties: {
            address: { type: 'string', example: 'Ashram Road, Navrangpura, Ahmedabad, Gujarat 380009, India' },
            pickupAddress: { type: 'string', example: 'Ashram Road, Navrangpura, Ahmedabad' },
            shortName: { type: 'string', example: 'Ashram Road' },
            city: { type: 'string', nullable: true, example: 'Ahmedabad' },
            postalCode: { type: 'string', nullable: true, example: '380009' },
            lat: { type: 'number', example: 23.0225 },
            lng: { type: 'number', example: 72.5714 },
        },
    },
    MapsRouteRequest: {
        type: 'object',
        required: ['origin', 'destination'],
        properties: {
            origin: { $ref: '#/components/schemas/Coordinate' },
            destination: { $ref: '#/components/schemas/Coordinate' },
            stops: {
                type: 'array',
                maxItems: 5,
                items: { $ref: '#/components/schemas/Coordinate' },
                default: [],
            },
        },
    },
    MapsRouteResponse: {
        type: 'object',
        properties: {
            distanceMeters: { type: 'integer', example: 11400 },
            durationSeconds: { type: 'integer', example: 1620 },
            polyline: { type: 'string', example: 'encoded_route' },
        },
    },
};
//# sourceMappingURL=index.js.map