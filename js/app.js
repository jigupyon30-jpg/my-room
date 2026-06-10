// 保存データの管理
const StorageModule = {
    storageKey: "my-room-posts-v1",

    getPosts() {
        const postsJson = localStorage.getItem(this.storageKey);
        return postsJson ? JSON.parse(postsJson) : [];
    },

    savePosts(posts) {
        localStorage.setItem(this.storageKey, JSON.stringify(posts));
    }
};

// DOM要素取得
const elements = {
    memoInput: document.getElementById("memoInput"),
    photoInput: document.getElementById("photoInput"),
    photoPreviewList: document.getElementById("photoPreviewList"),
    saveButton: document.getElementById("saveButton"),
    cancelEditButton: document.getElementById("cancelEditButton"),
    timelineList: document.getElementById("timelineList"),
    letterCount: document.getElementById("letterCount"),
    postCount: document.getElementById("postCount"),
    memoCard: document.querySelector(".memo-card"),
    hashtagSuggestionList: document.getElementById("hashtagSuggestionList"),
    searchInput: document.getElementById("searchInput"),
    clearSearchButton: document.getElementById("clearSearchButton"),
    searchStatus: document.getElementById("searchStatus"),
};

// 投稿用の状態管理
const PostState = {
    selectedPhotos: [],
    editingPostId: null,
    searchKeyword: ""
};

// 日付表示の管理
const DateModule = {
    formatDate (dateString) {
        const date = new Date(dateString);

        const month = date.getMonth() + 1;
        const day = date.getDate();
        const hour = String(date.getHours()).padStart(2, "0");
        const minute = String(date.getMinutes()).padStart(2, "0");

        return `${month}月${day}日 ${hour}:${minute}`;
    }
};

// 本文内の日付抽出
const DateExtractModule = {
    extractDates(text) {
        const datePattern = /\b(20\d{2})[./-](\d{1,2})[./-](\d{1,2})\b/g;
        const dates = [];
        let match;

        while ((match = datePattern.exec(text)) !== null) {
            const year = match[1];
            const month = match[2].padStart(2, "0");
            const day = match[3].padStart(2, "0");

            const normalizedDate = `${year}-${month}-${day}`;

            if (this.isValidDate(normalizedDate)) {
                dates.push(normalizedDate);
            }
        }

        return [...new Set(dates)];
    },

    isValidDate(dateString) {
        const date = new Date(dateString);
        return !Number.isNaN(date.getTime()) && dateString === date.toISOString().slice(0, 10);
    },

    formatDisplayDate(dateString) {
        const [year, month, day] = dateString.split("-");
        return ` ${year}.${month}.${day}`;
    }
};

// ハッシュタグ
const HashtagModule = {
    extractHashtags(text) {
        const hashtagPattern = /#[^\s#]+/g;
        const matches = text.match(hashtagPattern) || [];
        return [...new Set(matches)];
    },

    getAllHashtags() {
        const posts = StorageModule.getPosts();
        const hashtags = posts.flatMap((post) => post.hashtags || []);
        return [...new Set(hashtags)];
    },

    renderSuggestions() {
        const hashtags = this.getAllHashtags();
        elements.hashtagSuggestionList.innerHTML = "";

        if (hashtags.length === 0) {
            elements.hashtagSuggestionList.innerHTML = `
                <p class="hashtag-suggestion--empty">
                    まだタグはありません。本文に #推し みたいに書くと追加されます。
                </p>
            `;
            return;
        }

        hashtags.forEach((tag) => {
            const button = document.createElement("button");
            button.className = "hashtag-suggestion";
            button.type = "button";
            button.textContent = tag;
            button.dataset.hashtag = tag;

            elements.hashtagSuggestionList.appendChild(button);
        });
    },

    addTagToMemo(tag) {
        const currentText = elements.memoInput.value;
        const needsSpace = currentText && !currentText.endsWith(" ") && !currentText.endsWith("\n");

        elements.memoInput.value = `${currentText}${needsSpace ? " " : ""}${tag} `;
        elements.memoInput.focus();

        UiModule.updateLetterCount();
    },

    searchByTag(tag) {
        PostState.searchKeyword = tag;
        elements.searchInput.value = tag;

        SearchModule.updateSearchUi();
        TimelineModule.renderTimeline();
    }
};

// 画像選択・プレビューの管理
const PhotoModule = {
    maxPhotos: 2,

    handlePhotoSelect(event) {
        const files = Array.from(event.target.files);

        if (files.length === 0) {
            return;
        }

        files.forEach((file) => {
            if (PostState.selectedPhotos.length >= PhotoModule.maxPhotos) {
                alert("写真は2枚まで貼れます");
                return;
            }
            if (!file.type.startsWith("image/")) {
                alert("画像ファイルを選んでください");
                return;
            }

            const reader = new FileReader();

            reader.onload = () => {
                PostState.selectedPhotos.push(reader.result);
                PhotoModule.renderPreview();
            };

            reader.readAsDataURL(file);
        });

        elements.photoInput.value = "";
    },

    renderPreview() {
        elements.photoPreviewList.innerHTML = "";

        PostState.selectedPhotos.forEach((photoSrc, index) => {
            const previewItem = document.createElement("div");
            previewItem.className = "photo-preview";

            previewItem.innerHTML = `
                <img src="${photoSrc}" alt="選択した写真">
                    <button class="photo-preview__delete" type="button" data-photo-index="${index}">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
            `;
            elements.photoPreviewList.appendChild(previewItem);
        });
    },
    
    deletePreviewPhoto(index) {
        PostState.selectedPhotos.splice(index, 1);
        PhotoModule.renderPreview();
    },

    resetPhotos() {
        PostState.selectedPhotos = [];
        PhotoModule.renderPreview();
    }
};

// 投稿の追加・編集・削除の管理
const PostModule = {
    savePost() {
        if (PostState.editingPostId) {
            this.updatePost();
            return;
        }

        this.createPost();
    },

    createPost() {
        const text = elements.memoInput.value.trim();

        if (!text && PostState.selectedPhotos.length === 0) {
            alert("ひとことか写真を入れてから保存してね");
            return;
        }

        const posts = StorageModule.getPosts();
        const hashtags = HashtagModule.extractHashtags(text);
        const linkedDates = DateExtractModule.extractDates(text);

        const newPost = {
            id: crypto.randomUUID(),
            text: text,
            photos: [...PostState.selectedPhotos],
            hashtags: hashtags,
            linkedDates: linkedDates,
            createdAt: new Date().toISOString(),
            updatedAt: null
        };

        posts.unshift(newPost);
        StorageModule.savePosts(posts);

        FormModule.resetForm();
        TimelineModule.renderTimeline();
        HashtagModule.renderSuggestions();
    },

    startEdit(postId) {
        const posts = StorageModule.getPosts();
        const targetPost = posts.find((post) => post.id === postId);

        if (!targetPost) {
            return;
        }

        PostState.editingPostId = postId;
        PostState.selectedPhotos = [...(targetPost.photos || [])];

        elements.memoInput.value = targetPost.text || "";
        elements.saveButton.textContent = "更新する";
        elements.memoCard.classList.add("is-editing");

        PhotoModule.renderPreview();
        UiModule.updateLetterCount();

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });

        elements.memoInput.focus();
    },

    updatePost() {
        const text = elements.memoInput.value.trim();

        if (!text && PostState.selectedPhotos.length === 0) {
            alert("ひとことか写真を入れてから更新してね");
            return;
        }

        const posts = StorageModule.getPosts();


        const updatedPosts = posts.map((post) => {
            if (post.id !== PostState.editingPostId) {
                return post;
            }

            return {
                ...post,
                text: text,
                photos: [...PostState.selectedPhotos],
                hashtags: HashtagModule.extractHashtags(text),
                linkedDates: DateExtractModule.extractDates(text),
                updatedAt: new Date().toISOString()
            };
        });

        StorageModule.savePosts(updatedPosts);

        FormModule.resetForm();
        TimelineModule.renderTimeline();
        HashtagModule.renderSuggestions();
    },

    deletePost(postId) {
        const isDelete = confirm("この投稿を消しますか？");

        if (!isDelete) {
            return;
        }

        const posts = StorageModule.getPosts();
        const filteredPosts = posts.filter((post) => post.id !== postId);

        StorageModule.savePosts(filteredPosts);

        if (PostState.editingPostId === postId) {
            FormModule.resetForm();
        }

        TimelineModule.renderTimeline();
        HashtagModule.renderSuggestions();
    }
};

// 入力フォーム状態
const FormModule = {
    resetForm() {
        PostState.editingPostId = null;

        elements.memoInput.value = "";
        elements.saveButton.textContent = "保存する";
        elements.memoCard.classList.remove("is-editing");

        PhotoModule.resetPhotos();
        UiModule.updateLetterCount();
    }
};

// 絞り込み
const SearchModule = {
    handleSearchInput() {
        PostState.searchKeyword = elements.searchInput.value.trim();

        this.updateSearchUi();
        TimelineModule.renderTimeline();
    },

    clearSearch() {
        PostState.searchKeyword = "";
        elements.searchInput.value = "";

        this.updateSearchUi();
        TimelineModule.renderTimeline();
    },

    filterPosts(posts) {
        const keyword = PostState.searchKeyword.trim().toLowerCase();

        if (!keyword) {
            return posts;
        }

        return posts.filter((post) => {
            const text = (post.text || "").toLowerCase();
            const hashtags = (post.hashtags || []).map((tag) => tag.toLowerCase());

            const isTextMatch = text.includes(keyword);
            const isHashtagMatch = hashtags.some((tag) => tag.includes(keyword));

            return isTextMatch || isHashtagMatch;
        });
    },

    updateSearchUi() {
        const keyword = PostState.searchKeyword;

        if (keyword) {
            elements.clearSearchButton.classList.add("is-show");
            elements.searchStatus.textContent = `「${keyword}」で検索中`;
            return;
        }

        elements.clearSearchButton.classList.remove("is-show");
        elements.searchStatus.textContent = "";
    }
};

// タイムライン描画の管理
const TimelineModule = {
    renderTimeline() {
        const allPosts = StorageModule.getPosts();
        const posts = SearchModule.filterPosts(allPosts);

        elements.timelineList.innerHTML = "";
        elements.postCount.textContent = `${posts.length}件`;

        if (posts.length === 0) {
            const message = PostState.searchKeyword
                ? "検索に合う投稿がありません。"
                : "まだ投稿はありません。<br>ここだけの気持ちをそっと残してみてね。";

            elements.timelineList.innerHTML = `
                <div class="empty-message">
                    ${message}
                </div>
            `;
            return;
        }

        posts.forEach((post) => {
            const postCard = document.createElement("article");
            postCard.className = "post-card";

            const photoHtml = TimelineModule.createPhotoHtml(post.photos);
            const hashtagHtml = TimelineModule.createHashtagHtml(post.hashtags);
            const dateHtml = TimelineModule.createDateHtml(post.linkedDates);
            const editedText = post.updatedAt ? "・編集済み" : "";

            postCard.innerHTML = `
                ${
                    post.text
                        ? `<p class="post-card__text">${TimelineModule.escapeHtml(post.text)}</p>`
                        : ""
                }
                ${hashtagHtml}
                ${dateHtml}
                ${photoHtml}

                <div class="post-card__footer">
                    <time class="post-card__date">${DateModule.formatDate(post.createdAt)}${editedText}</time>

                    <div class="post-card__actions">
                        <button class="post-card__edit" type="button" data-post-id="${post.id}">
                            <i class="fa-regular fa-pen-to-square"></i>
                            編集
                        </button>

                        <button class="post-card__delete" type="button" data-post-id="${post.id}">
                            <i class="fa-regular fa-trash-can"></i>
                            消す
                        </button>
                    </div>
                </div>
            `;
            elements.timelineList.appendChild(postCard);
        });
    },

    createPhotoHtml(photos) {
        if (!photos || photos.length === 0) {
            return "";
        }

        const photoItems = photos
            .map((photo) => {
                return `
                    <div class="post-card__photo">
                        <img src="${photo}" alt="投稿写真">
                    </div>
                `;
            })
            .join("");

        return `
            <div class="post-card__photos">
                ${photoItems}
            </div>
        `;
    },

    createHashtagHtml(hashtags) {
        if (!hashtags || hashtags.length === 0) {
            return "";
        }

        const hashtagItems = hashtags
            .map((tag) => {
                return `
                    <button class="post-card__hashtag" type="button" data-search-tag="${TimelineModule.escapeHtml(tag)}">
                        ${TimelineModule.escapeHtml(tag)}
                    </button>
                `;
            })
            .join("");

        return `
            <div class="post-card__hashtags">
                ${hashtagItems}
            </div>
        `;
    },

    createDateHtml(dates) {
        if (!dates || dates.length === 0) {
            return "";
        }

        const dateItems = dates
            .map((date) => {
                return `
                    <span class="post-card__date-tag">
                        <i class="fa-regular fa-calendar"></i>
                        ${DateExtractModule.formatDisplayDate(date)}
                    </span>
                `
            })
            .join("");

        return `
            <div class="post-card__dates">
                ${dateItems}
            </div>
        `;
    },

    escapeHtml(text) {
        return text
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;")
            .replaceAll("'", "&#039;");
    }
};

// UI表示の管理
const UiModule = {
    updateLetterCount() {
        const count = elements.memoInput.value.length;
        elements.letterCount.textContent = `${count}文字`;
    }
};

// イベント登録
const EventModule = {
    init() {
        elements.memoInput.addEventListener("input", UiModule.updateLetterCount);
        elements.photoInput.addEventListener("change", PhotoModule.handlePhotoSelect);
        elements.searchInput.addEventListener("input", () => {
            SearchModule.handleSearchInput();
        });
        elements.clearSearchButton.addEventListener("click", () => {
            SearchModule.clearSearch();
        });
        elements.saveButton.addEventListener("click", () => {
            PostModule.savePost();
        });
        elements.cancelEditButton.addEventListener("click", () => {
            FormModule.resetForm();
        });

        elements.photoPreviewList.addEventListener("click", (event) => {
            const deleteButton = event.target.closest(".photo-preview__delete");

            if (!deleteButton) {
                return;
            }

            const photoIndex = Number(deleteButton.dataset.photoIndex);
            PhotoModule.deletePreviewPhoto(photoIndex);
        });

        elements.timelineList.addEventListener("click", (event) => {
            const editButton = event.target.closest(".post-card__edit");
            const deleteButton = event.target.closest(".post-card__delete");
            const hashtagButton = event.target.closest(".post-card__hashtag");

            if (hashtagButton) {
                const tag = hashtagButton.dataset.searchTag;
                HashtagModule.searchByTag(tag);
                return;
            }

            if (editButton) {
                const postId = editButton.dataset.postId;
                PostModule.startEdit(postId);
                return;
            }

            if (deleteButton) {
                const postId = deleteButton.dataset.postId;
                PostModule.deletePost(postId);
            }
        });

        elements.hashtagSuggestionList.addEventListener("click", (event) => {
            const hashtagButton = event.target.closest(".hashtag-suggestion");

            if (!hashtagButton) {
                return;
            }

            const hashtag = hashtagButton.dataset.hashtag;
            HashtagModule.addTagToMemo(hashtag);
        });
    }
};

// アプリ初期化
const App = {
    init() {
        EventModule.init();
        UiModule.updateLetterCount();
        TimelineModule.renderTimeline();
        HashtagModule.renderSuggestions();
        SearchModule.updateSearchUi();
    }
};

App.init();