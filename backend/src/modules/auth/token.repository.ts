import { BaseRepository } from "../../shared/baseRepository.js";
import type { ObjectIdLike } from "../../shared/types.js";
import { Token, type IToken } from "./token.model.js";

class TokenRepository extends BaseRepository<IToken> {
    constructor() {
        super(Token);
    }

    findActiveToken(token: string) {
        return this.findOne({ token, isValid: true });
    }

    invalidateToken(token: string) {
        return this.findOneAndUpdate({ token }, { isValid: false });
    }

    invalidateUserTokens(userId: ObjectIdLike) {
        return this.updateMany({ user: userId }, { isValid: false });
    }
}

export const tokenRepository = new TokenRepository();
