package com.campus.mental.chat;

import com.campus.mental.agent.CampusAgent;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

@Component
public class ChatWorker {
    private static final Logger log = LoggerFactory.getLogger(ChatWorker.class);
    private final CampusAgent agent;
    private final ChatJobService jobs;
    private final ChatModelClient model;
    private final AtomicBoolean running = new AtomicBoolean();
    private final ExecutorService executor = Executors.newSingleThreadExecutor(
            Thread.ofPlatform().name("ai-chat-worker").factory());

    public ChatWorker(ChatJobService jobs, ChatModelClient model, CampusAgent agent) {
        this.agent = agent;
        this.jobs = jobs;
        this.model = model;
    }

    @Scheduled(fixedDelayString = "${campus.chat.task-check-ms:1000}")
    public void schedule() {
        if (running.compareAndSet(false, true)) {
            executor.execute(() -> {
                try {
                    process();
                } catch (RuntimeException exception) {
                    // Log the failure class only. Student content and model responses are private.
                    log.warn("AI task worker failed: {}", exception.getClass().getSimpleName());
                } finally {
                    running.set(false);
                }
            });
        }
    }

    private void process() {
        ChatJobService.Job job = jobs.claim();
        if (job == null) {
            return;
        }
        if (job.exhausted()) {
            jobs.fail(job, "MODEL_INTERRUPTED");
            return;
        }
        try {
            var prompt = jobs.prompt(job);
            if (prompt.isEmpty()) {
                jobs.cancel(job);
                return;
            }
            if (job.isReply()) {
                var answer = agent.studentReply(prompt);
                jobs.completeReply(job, answer.message(), answer.cards());
            } else {
                jobs.completeSummary(job, jobs.parseSummary(model.complete(prompt, 1200)), model.modelName());
            }
        } catch (ChatModelClient.ModelFailure failure) {
            jobs.fail(job, failure.code());
        } catch (RuntimeException exception) {
            log.warn("AI task {} failed: {}", job.id(), exception.getClass().getSimpleName());
            jobs.fail(job, "MODEL_PROCESSING_FAILED");
        }
    }

    @PreDestroy
    public void shutdown() {
        executor.shutdownNow();
    }
}
