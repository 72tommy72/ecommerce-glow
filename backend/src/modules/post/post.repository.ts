import { BaseRepository } from "../../shared/baseRepository.js";
import { Post, POST_STATUS, type IPost } from "./post.model.js";

const AUTHOR = { path: "createdBy", select: "userName profileImage" };

class PostRepository extends BaseRepository<IPost> {
    constructor() {
        super(Post);
    }

    findBySlug(slug: string) {
        return this.findOne({ slug }, { populate: [AUTHOR] });
    }

    /** Public index — published posts only, newest first. */
    findPublished({ skip, limit }: { skip: number; limit: number }) {
        return this.find(
            { status: POST_STATUS.PUBLISHED },
            { skip, limit, sort: { publishedAt: -1 }, populate: [AUTHOR] }
        );
    }

    /** Admin index — drafts included. */
    findAllDetailed({ skip, limit }: { skip: number; limit: number }) {
        return this.find({}, { skip, limit, sort: { createdAt: -1 }, populate: [AUTHOR] });
    }
}

export const postRepository = new PostRepository();
