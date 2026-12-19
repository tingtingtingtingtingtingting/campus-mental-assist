package com.campus.mental.security;

import com.campus.mental.common.security.Secrets;
import com.campus.mental.config.AuthProperties;
import com.campus.mental.user.dto.Person;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.time.Instant;
import java.util.Base64;

@Service
public class TokenService {
    private final JwtEncoder encoder;
    private final JwtDecoder decoder;
    private final AuthProperties properties;

    public TokenService(AuthProperties properties, Environment environment) {
        this.properties = properties;
        String secret = properties.jwtSecret();
        if (secret == null || secret.isBlank()) {
            if (environment.acceptsProfiles(Profiles.of("prod"))) {
                throw new IllegalStateException("Production JWT secret must be configured");
            }
            secret = Secrets.randomToken();
        }
        byte[] keyBytes = Base64.getUrlDecoder().decode(secret);
        if (keyBytes.length < 32) throw new IllegalArgumentException("JWT secret requires at least 32 random bytes");
        SecretKey key = new SecretKeySpec(keyBytes, "HmacSHA256");
        encoder = new NimbusJwtEncoder(new ImmutableSecret<>(key));
        NimbusJwtDecoder jwtDecoder = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
        jwtDecoder.setJwtValidator(JwtValidators.createDefaultWithIssuer(properties.issuer()));
        decoder = jwtDecoder;
    }

    public String accessToken(Person person, String sessionId, Instant expiresAt) {
        JwtClaimsSet claims = JwtClaimsSet.builder().issuer(properties.issuer()).subject(person.accountId())
                .issuedAt(Instant.now()).expiresAt(expiresAt).claim("kind", "access")
                .claim("sid", sessionId).claim("cv", Long.toString(person.credentialVersion())).build();
        return encode(claims);
    }

    public String mediaTicket(String mediaId, String sessionId, Instant expiresAt) {
        JwtClaimsSet.Builder claims = JwtClaimsSet.builder().issuer(properties.issuer()).subject(mediaId)
                .issuedAt(Instant.now()).expiresAt(expiresAt).claim("kind", "media");
        if (sessionId != null) claims.claim("sid", sessionId);
        return encode(claims.build());
    }

    private String encode(JwtClaimsSet claims) {
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
    }

    public Jwt decode(String token, String expectedKind) {
        Jwt jwt = decoder.decode(token);
        if (!expectedKind.equals(jwt.getClaimAsString("kind"))
                || jwt.getExpiresAt() == null || !jwt.getExpiresAt().isAfter(Instant.now())) {
            throw new JwtException("Invalid token purpose or expiry");
        }
        return jwt;
    }
}
