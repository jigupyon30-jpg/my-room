// 保存データの管理
const StorageModule = {
    storageKey: "my-room-posts-v1",

    getPosts() {
        const postsJson = localStorage.getItem(this.storageKey);
        return postsJson ? JSON.parse(postsJson) : [];
    },
};

// DOM要素取得
const elements = {
    calendarTitle: document.getElementById("calendarTitle"),
    calendarGrid: document.getElementById("calendarGrid"),
    prevMonthButton: document.getElementById("prevMonthButton"),
    nextMonthButton: document.getElementById("nextMonthButton"),
    selectedDateTitle: document.getElementById("selectedDateTitle"),
    selectedPostCount: document.getElementById("selectedPostCount"),
    datePostList: document.getElementById("datePostList")
};

// カレンダー状態の管理
const CalendarState = {
    currentDate: new Date(),
    selectedDate: null
};

// 日付の整形管理
const DateModule = {
    formatDateKey(year, month, day) {
        const monthText = String(month).padStart(2, "0");
        const dayText = String(day).padStart(2, "0");

        return `${year}-${monthText}-${dayText}`;
    },

    formatDisplayDate(dateKey) {
        const [year, month, day] = dateKey.split("-");
        return `${year}.${month}.${day}`;
    },

    formatPostDate(dateString) {
        const date = new Date(dateString);

        const month = date.getMonth() + 1;
        const day = date.getDate();
        const hour = String(date.getHours()).padStart(2, "0");
        const minute = String(date.getMinutes()).padStart(2, "0");

        return `${month}月${day}日 ${hour}:${minute}`;
    }
};

// 投稿と日付の紐付け
const CalendarPostModule = {
    getPostsByDate(dateKey) {
        const posts = StorageModule.getPosts();
        
        return posts.filter((post) => {
            const linkedDates = post.linkedDates || [];
            return linkedDates.includes(dateKey);
        });
    },

    getDateMap() {
        const posts = StorageModule.getPosts();
        const dateMap = {};

        posts.forEach((post) => {
            const linkedDates = post.linkedDates || [];

            linkedDates.forEach((dateKey) => {
                if (!dateMap[dateKey]) {
                    dateMap[dateKey] = [];
                }

                dateMap[dateKey].push(post);
            });
        });

        return dateMap;
    }
};

// カレンダー描画
const CalendarModule = {
    renderCalendar() {
        const year = CalendarState.currentDate.getFullYear();
        const month = CalendarState.currentDate.getMonth() + 1;

        const firstDay = new Date(year, month - 1, 1);
        const lastDay = new Date(year, month, 0);

        const startWeekDay = firstDay.getDay();
        const lastDate = lastDay.getDate();

        const dateMap = CalendarPostModule.getDateMap();

        elements.calendarTitle.textContent = `${year}年${month}月`;
        elements.calendarGrid.innerHTML ="";

        for (let i = 0; i < startWeekDay; i++) {
            const emptyCell = document.createElement("div");
            emptyCell.className = "calendar-day is-empty";
            elements.calendarGrid.appendChild(emptyCell);
        }

        for (let day = 1; day <= lastDate; day++) {
            const dateKey = DateModule.formatDateKey(year, month, day);
            const hasPost = Boolean(dateMap[dateKey]);
            const isSelected = CalendarState.selectedDate === dateKey;

            const dayButton = document.createElement("button");
            dayButton.className = "calendar-day";
            dayButton.type = "button";
            dayButton.dataset.date = dateKey;
            dayButton.textContent = day;

            if (hasPost) {
                dayButton.classList.add("has-post");

                const dot = document.createElement("span");
                dot.className = "calendar-day__dot";
                dayButton.appendChild(dot);
            }

            if (isSelected) {
                dayButton.classList.add("is-selected");
            }

            elements.calendarGrid.appendChild(dayButton);
        }
    },

    moveMonth(moveCount) {
        CalendarState.currentDate.setMonth(CalendarState.currentDate.getMonth() + moveCount);
        CalendarModule.renderCalendar();
    },

    selectedDate(dateKey) {
        CalendarState.selectedDate = dateKey;

        CalendarModule.renderCalendar();
        DatePostModule.renderPosts(dateKey);
    }
};

// 選択日の投稿描画
const DatePostModule = {
    renderPosts(dateKey) {
        const posts = CalendarPostModule.getPostsByDate(dateKey);

        elements.selectedDateTitle.textContent = DateModule.formatDisplayDate(dateKey);
        elements.selectedPostCount.textContent = `${posts.length}件`;
        elements.datePostList.innerHTML = "";

        if (posts.length === 0) {
            elements.datePostList.innerHTML = `
                <div class="empty-message">この日に紐づいた投稿はありません。</div>
            `;
            return;
        }

        posts.forEach((post) => {
            const postCard = document.createElement("article");
            postCard.className = "date-post-card";

            const photoHtml = this.createPhotoHtml(post.photos);

            postCard.innerHTML = `
                ${
                    post.text
                        ? `<p class="date-post-card__text">${this.escapeHtml(post.text)}</p>`
                        : ""
                }
                ${photoHtml}

                <time class="date-post-card__date">投稿：${DateModule.formatPostDate(post.createdAt)}</time>
            `;

            elements.datePostList.appendChild(postCard);
        });
    },

    createPhotoHtml(photos) {
        if (!photos || photos.length === 0) {
            return "";
        }

        const photoItems = photos
            .map((photo) => {
                return `
                    <div class="date-post-card__photo">
                        <img src="${photo}" alt="投稿写真">
                    </div>
                `;
            })
            .join("");

        return `
            <div class="date-post-card__photos">
                ${photoItems}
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

// イベントの登録
const EventModule = {
    init() {
        elements.prevMonthButton.addEventListener("click", () => {
            CalendarModule.moveMonth(-1);
        });

        elements.nextMonthButton.addEventListener("click", () => {
            CalendarModule.moveMonth(1);
        });

        elements.calendarGrid.addEventListener("click", (event) => {
            const dayButton = event.target.closest(".calendar-day");

            if (!dayButton || dayButton.classList.contains("is-empty")) {
                return;
            }

            const dateKey = dayButton.dataset.date;
            CalendarModule.selectedDate(dateKey);
        });
    }
};

// アプリ初期化
const App = {
    init() {
        EventModule.init();
        CalendarModule.renderCalendar();
    }
};

App.init();